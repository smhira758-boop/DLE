import "server-only";
import { createClient } from "@/lib/supabase/server";
import { OPEN_LEASE_STATUSES } from "@/lib/labels";
import { EVIDENCE_BUCKET } from "@/lib/storage";
import type { Profile, Project, ProjectStatus, Report, ReportStatus } from "@/types/domain";

async function count(q: PromiseLike<{ count: number | null }>) {
  const { count } = await q;
  return count ?? 0;
}

export async function getAdminOverview() {
  const supabase = await createClient();
  const head = { count: "exact" as const, head: true };
  const [users, pending, published, applications, openReports, activeLeases] = await Promise.all([
    count(supabase.from("profiles_public").select("id", head)),
    count(supabase.from("projects").select("id", head).eq("status", "pending_review")),
    count(supabase.from("projects").select("id", head).eq("status", "published")),
    count(supabase.from("applications").select("id", head)),
    count(supabase.from("reports").select("id", head).in("status", ["open", "reviewing"])),
    count(supabase.from("leases").select("id", head).in("status", OPEN_LEASE_STATUSES)),
  ]);
  return { users, pending, published, applications, openReports, activeLeases };
}

export interface AdminProjectRow extends Project {
  creator: { display_name: string } | null;
}

export async function listProjectsForAdmin(status: ProjectStatus | "all", limit = 100): Promise<AdminProjectRow[]> {
  const supabase = await createClient();
  let q = supabase
    .from("projects")
    .select("*, creator:profiles_public!projects_creator_id_fkey(display_name)")
    .order(status === "pending_review" ? "submitted_at" : "updated_at", { ascending: status === "pending_review", nullsFirst: false })
    .limit(limit);
  if (status !== "all") q = q.eq("status", status);
  const { data, error } = await q;
  if (error) console.error("[admin] projects", error.message);
  return (data ?? []) as AdminProjectRow[];
}

export async function getProjectStatusCounts() {
  const supabase = await createClient();
  const statuses: ProjectStatus[] = ["pending_review", "changes_requested", "published", "paused", "rejected", "archived", "draft"];
  const entries = await Promise.all(
    statuses.map(async (s) => [s, await count(supabase.from("projects").select("id", { count: "exact", head: true }).eq("status", s))] as const),
  );
  return Object.fromEntries(entries) as Record<ProjectStatus, number>;
}

/** Short-lived signed URLs so admins can open private evidence without it ever being public. */
export async function signEvidenceUrls(paths: string[]) {
  if (!paths.length) return new Map<string, string>();
  const supabase = await createClient();
  const { data } = await supabase.storage.from(EVIDENCE_BUCKET).createSignedUrls(paths, 300);
  return new Map((data ?? []).filter((d) => d.signedUrl && d.path).map((d) => [d.path!, d.signedUrl]));
}

export interface AdminReportRow extends Report {
  project: Pick<Project, "id" | "title" | "slug" | "status"> | null;
  reporter: { display_name: string } | null;
}

export async function listReports(status: ReportStatus | "active" | "all", projectId?: string): Promise<AdminReportRow[]> {
  const supabase = await createClient();
  let q = supabase
    .from("reports")
    .select("*, project:projects(id, title, slug, status), reporter:profiles_public!reports_reporter_id_fkey(display_name)")
    .order("created_at", { ascending: false })
    .limit(200);
  if (status === "active") q = q.in("status", ["open", "reviewing"]);
  else if (status !== "all") q = q.eq("status", status);
  if (projectId) q = q.eq("project_id", projectId);
  const { data, error } = await q;
  if (error) console.error("[admin] reports", error.message);
  return (data ?? []) as AdminReportRow[];
}

export interface AdminUserRow extends Profile {
  is_admin: boolean;
  project_count: number;
}

export async function listUsers(search: string, page: number, pageSize = 25) {
  const supabase = await createClient();
  let q = supabase.from("profiles_public").select("*", { count: "exact" }).order("created_at", { ascending: false });
  const term = search.replace(/[%_,()*\\"']/g, " ").trim().slice(0, 80);
  if (term) q = q.ilike("display_name", `%${term}%`);
  const from = (page - 1) * pageSize;
  const { data, count: total, error } = await q.range(from, from + pageSize - 1);
  if (error && error.code !== "PGRST103") console.error("[admin] users", error.message);
  const rows = (data ?? []) as Profile[];
  const ids = rows.map((r) => r.id);

  const [admins, projects] = ids.length
    ? await Promise.all([
        supabase.rpc("admin_list_admin_ids", { p_user_ids: ids }),
        supabase.from("projects").select("creator_id").in("creator_id", ids),
      ])
    : [{ data: [] }, { data: [] }];

  const adminSet = new Set((admins.data ?? []) as string[]);
  const projectCounts = new Map<string, number>();
  for (const p of (projects.data ?? []) as { creator_id: string }[]) projectCounts.set(p.creator_id, (projectCounts.get(p.creator_id) ?? 0) + 1);

  return {
    users: rows.map((r) => ({ ...r, is_admin: adminSet.has(r.id), project_count: projectCounts.get(r.id) ?? 0 })) as AdminUserRow[],
    total: total ?? 0,
    pageCount: Math.ceil((total ?? 0) / pageSize),
  };
}

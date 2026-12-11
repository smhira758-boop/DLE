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
  /** The creator holds Pro: their listings are reviewed first. */
  creator_is_pro: boolean;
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
  const rows = (data ?? []) as Omit<AdminProjectRow, "creator_is_pro">[];
  const ids = [...new Set(rows.map((r) => r.creator_id))];
  const { data: pros } = ids.length ? await supabase.rpc("pro_user_ids", { p_user_ids: ids }) : { data: [] as string[] };
  const proIds = new Set((pros as string[] | null) ?? []);
  const withPlan = rows.map((r) => ({ ...r, creator_is_pro: proIds.has(r.creator_id) }));
  // Priority review: Pro creators' submissions go first; the order within each group is unchanged.
  if (status === "pending_review") withPlan.sort((a, b) => Number(b.creator_is_pro) - Number(a.creator_is_pro));
  return withPlan;
}

export interface AdminPlanMember {
  id: string;
  handle: string;
  display_name: string;
  email: string | null;
  plan: string;
  status: string;
  current_period_end: string | null;
}

async function membersWithPlans(supabase: Awaited<ReturnType<typeof createClient>>, ids: string[]) {
  if (!ids.length) return new Map<string, AdminPlanMember>();
  const [profiles, privates, plans] = await Promise.all([
    supabase.from("admin_profiles").select("id, handle, display_name").in("id", ids),
    supabase.from("profiles_private").select("id, email").in("id", ids),
    supabase.from("entitlements").select("user_id, plan, status, current_period_end").in("user_id", ids),
  ]);
  const emails = new Map((privates.data ?? []).map((p) => [p.id, p.email]));
  const planBy = new Map((plans.data ?? []).map((p) => [p.user_id, p]));
  return new Map(
    (profiles.data ?? []).map((p) => {
      const e = planBy.get(p.id!);
      return [
        p.id!,
        {
          id: p.id!,
          handle: p.handle ?? "",
          display_name: p.display_name ?? "",
          email: emails.get(p.id!) ?? null,
          plan: e?.plan ?? "free",
          status: e?.status ?? "active",
          current_period_end: e?.current_period_end ?? null,
        },
      ];
    }),
  );
}

export interface AdminPlanRequest {
  id: string;
  plan: "basic" | "pro";
  message: string | null;
  status: string;
  created_at: string;
  member: AdminPlanMember | null;
}

export async function listPlanRequests(status: "open" | "done"): Promise<AdminPlanRequest[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("plan_requests")
    .select("id, user_id, plan, message, status, created_at")
    .eq("status", status)
    .order("created_at", { ascending: status === "open" })
    .limit(200);
  if (error) console.error("[admin] plan requests", error.message);
  const rows = data ?? [];
  const members = await membersWithPlans(supabase, [...new Set(rows.map((r) => r.user_id))]);
  return rows.map((r) => ({
    id: r.id,
    plan: r.plan as "basic" | "pro",
    message: r.message,
    status: r.status,
    created_at: r.created_at,
    member: members.get(r.user_id) ?? null,
  }));
}

/** Members matching a handle or display name, with their current plan. */
export async function searchMembersForPlans(term: string): Promise<AdminPlanMember[]> {
  const clean = term.replace(/[%_,()*\\"']/g, " ").trim().slice(0, 60);
  if (clean.length < 2) return [];
  const supabase = await createClient();
  const { data } = await supabase
    .from("admin_profiles")
    .select("id")
    .or(`handle.ilike.%${clean}%,display_name.ilike.%${clean}%`)
    .limit(20);
  const ids = (data ?? []).map((r) => r.id!).filter(Boolean);
  const members = await membersWithPlans(supabase, ids);
  return ids.map((id) => members.get(id)).filter((m): m is AdminPlanMember => Boolean(m));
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
  let q = supabase.from("admin_profiles").select("*", { count: "exact" }).order("created_at", { ascending: false });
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

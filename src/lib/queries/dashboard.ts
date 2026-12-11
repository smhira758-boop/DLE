import "server-only";
import { createClient } from "@/lib/supabase/server";
import { OPEN_LEASE_STATUSES } from "@/lib/labels";
import { LISTING_STEPS, stepStates } from "@/lib/listing-steps";
import type { Application, ApplicationStatus, Lease, LeaseTerms, Notification, Project, ProjectMedia } from "@/types/domain";

type Client = Awaited<ReturnType<typeof createClient>>;

async function count(q: PromiseLike<{ count: number | null }>) {
  const { count } = await q;
  return count ?? 0;
}

// ---------------------------------------------------------------------------
// Creator
// ---------------------------------------------------------------------------
export interface CreatorProjectRow extends Project {
  lease_terms: LeaseTerms | null;
  project_media: Pick<ProjectMedia, "file_path" | "media_type" | "sort_order">[];
  pending_applications: number;
}

async function ownProjectIds(supabase: Client, userId: string) {
  const { data } = await supabase.from("projects").select("id").eq("creator_id", userId);
  return (data ?? []).map((p: { id: string }) => p.id);
}

export async function getCreatorOverview(userId: string) {
  const supabase = await createClient();
  const ids = await ownProjectIds(supabase, userId);
  const projects = () => supabase.from("projects").select("id", { count: "exact", head: true }).eq("creator_id", userId);

  const [total, published, awaiting, changes, pendingApps, activeLeases] = await Promise.all([
    count(projects()),
    count(projects().eq("status", "published")),
    count(projects().eq("status", "pending_review")),
    count(projects().eq("status", "changes_requested")),
    ids.length
      ? count(supabase.from("applications").select("id", { count: "exact", head: true }).in("project_id", ids).eq("status", "pending"))
      : Promise.resolve(0),
    count(
      supabase.from("leases").select("id", { count: "exact", head: true }).eq("creator_id", userId).in("status", OPEN_LEASE_STATUSES),
    ),
  ]);

  return { total, published, awaiting, changes, pendingApps, activeLeases };
}

export async function listCreatorProjects(userId: string): Promise<CreatorProjectRow[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("projects")
    .select("*, lease_terms(*), project_media(file_path, media_type, sort_order)")
    .eq("creator_id", userId)
    .order("updated_at", { ascending: false });
  const rows = (data ?? []) as Array<Omit<CreatorProjectRow, "pending_applications"> & { lease_terms: LeaseTerms | LeaseTerms[] | null }>;
  const ids = rows.map((r) => r.id);
  const pending = new Map<string, number>();
  if (ids.length) {
    const { data: apps } = await supabase.from("applications").select("project_id").in("project_id", ids).eq("status", "pending");
    for (const a of (apps ?? []) as { project_id: string }[]) pending.set(a.project_id, (pending.get(a.project_id) ?? 0) + 1);
  }
  return rows.map((r) => ({
    ...r,
    lease_terms: Array.isArray(r.lease_terms) ? (r.lease_terms[0] ?? null) : r.lease_terms,
    project_media: [...(r.project_media ?? [])].sort((a, b) => a.sort_order - b.sort_order),
    pending_applications: pending.get(r.id) ?? 0,
  }));
}

export interface ApplicationRow extends Application {
  project: Pick<Project, "id" | "title" | "slug" | "creator_id"> | null;
  operator: { id: string; display_name: string; headline: string | null; bio: string | null; created_at: string } | null;
  creator?: { display_name: string } | null;
}

export async function listReceivedApplications(
  userId: string,
  opts: { status?: ApplicationStatus | "all"; projectId?: string } = {},
): Promise<ApplicationRow[]> {
  const supabase = await createClient();
  const ids = await ownProjectIds(supabase, userId);
  if (!ids.length) return [];
  let q = supabase
    .from("applications")
    .select(
      "*, project:projects(id, title, slug, creator_id), operator:profiles_public!applications_operator_id_fkey(id, display_name, headline, bio, created_at)",
    )
    .in("project_id", opts.projectId && ids.includes(opts.projectId) ? [opts.projectId] : ids)
    .order("created_at", { ascending: false });
  if (opts.status && opts.status !== "all") q = q.eq("status", opts.status);
  const { data, error } = await q;
  if (error) console.error("[dashboard] applications", error.message);
  return (data ?? []) as ApplicationRow[];
}

// ---------------------------------------------------------------------------
// Operator
// ---------------------------------------------------------------------------
export async function getOperatorOverview(userId: string) {
  const supabase = await createClient();
  const apps = () => supabase.from("applications").select("id", { count: "exact", head: true }).eq("operator_id", userId);
  const [saved, pending, accepted, activeLeases] = await Promise.all([
    count(supabase.from("saved_projects").select("id", { count: "exact", head: true }).eq("user_id", userId)),
    count(apps().eq("status", "pending")),
    count(apps().eq("status", "accepted")),
    count(
      supabase.from("leases").select("id", { count: "exact", head: true }).eq("operator_id", userId).in("status", OPEN_LEASE_STATUSES),
    ),
  ]);
  return { saved, pending, accepted, activeLeases };
}

export async function listOperatorApplications(userId: string, status?: ApplicationStatus | "all"): Promise<ApplicationRow[]> {
  const supabase = await createClient();
  let q = supabase
    .from("applications")
    .select("*, project:projects(id, title, slug, creator_id, creator:profiles_public!projects_creator_id_fkey(display_name))")
    .eq("operator_id", userId)
    .order("created_at", { ascending: false });
  if (status && status !== "all") q = q.eq("status", status);
  const { data, error } = await q;
  if (error) console.error("[dashboard] operator applications", error.message);
  return ((data ?? []) as Array<Omit<ApplicationRow, "operator" | "creator" | "project"> & { project: (ApplicationRow["project"] & { creator: { display_name: string } | null }) | null }>).map(
    (row) => ({ ...row, operator: null, creator: row.project?.creator ?? null }),
  );
}

export interface SavedRow {
  id: string;
  created_at: string;
  project: (Project & { lease_terms: LeaseTerms | LeaseTerms[] | null; project_media: Pick<ProjectMedia, "file_path" | "media_type" | "sort_order">[] }) | null;
}

export async function listSavedProjects(userId: string): Promise<SavedRow[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("saved_projects")
    .select("id, created_at, project:projects(*, lease_terms(*), project_media(file_path, media_type, sort_order))")
    .eq("user_id", userId)
    .order("created_at", { ascending: false });
  return (data ?? []) as unknown as SavedRow[];
}

// ---------------------------------------------------------------------------
// Leases
// ---------------------------------------------------------------------------
export interface LeaseRow extends Lease {
  project: Pick<Project, "id" | "title" | "slug" | "category"> | null;
  creator: { display_name: string } | null;
  operator: { display_name: string } | null;
}

export async function listLeases(userId: string, role: "creator" | "operator"): Promise<LeaseRow[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("leases")
    .select(
      "*, project:projects(id, title, slug, category), creator:profiles_public!leases_creator_id_fkey(display_name), operator:profiles_public!leases_operator_id_fkey(display_name)",
    )
    .eq(role === "creator" ? "creator_id" : "operator_id", userId)
    .order("updated_at", { ascending: false });
  if (error) console.error("[dashboard] leases", error.message);
  return (data ?? []) as LeaseRow[];
}

/** Every lease the member is part of, as creator or operator (RLS also limits this). */
export async function listAllLeases(userId: string): Promise<LeaseRow[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("leases")
    .select(
      "*, project:projects(id, title, slug, category), creator:profiles_public!leases_creator_id_fkey(display_name), operator:profiles_public!leases_operator_id_fkey(display_name)",
    )
    .or(`creator_id.eq.${userId},operator_id.eq.${userId}`)
    .order("updated_at", { ascending: false });
  if (error) console.error("[dashboard] all leases", error.message);
  return (data ?? []) as LeaseRow[];
}

// ---------------------------------------------------------------------------
// Dashboard helpers
// ---------------------------------------------------------------------------
export interface ListingProgress {
  done: number;
  total: number;
}

/** How many of the listing editor's steps each project has completed (optional steps count as done). */
export async function getListingProgress(projects: CreatorProjectRow[]): Promise<Map<string, ListingProgress>> {
  const result = new Map<string, ListingProgress>();
  const ids = projects.map((p) => p.id);
  if (!ids.length) return result;
  const supabase = await createClient();
  const [{ data: evidence }, { data: metrics }] = await Promise.all([
    supabase.from("project_evidence").select("id, project_id").in("project_id", ids),
    supabase.from("project_metrics").select("metric, project_id").in("project_id", ids),
  ]);
  for (const p of projects) {
    const states = stepStates({
      project: p,
      media: p.project_media,
      metrics: (metrics ?? []).filter((m) => m.project_id === p.id),
      evidence: (evidence ?? []).filter((e) => e.project_id === p.id),
      terms: p.lease_terms,
    });
    const values = Object.values(states);
    result.set(p.id, { done: values.filter((s) => s !== "incomplete").length, total: LISTING_STEPS.length });
  }
  return result;
}

export async function listRecentNotifications(userId: string, limit = 4): Promise<Notification[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("notifications")
    .select("*")
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(limit);
  return (data ?? []) as Notification[];
}

export async function getOperatorNiches(userId: string): Promise<string[]> {
  const supabase = await createClient();
  const { data } = await supabase.from("operator_prefs").select("niches").eq("user_id", userId).maybeSingle();
  return data?.niches ?? [];
}

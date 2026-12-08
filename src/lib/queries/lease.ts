import "server-only";
import { createClient } from "@/lib/supabase/server";
import type { HandoverItem, Lease, LeaseAgreement, LeaseEvent, Profile, Project } from "@/types/domain";

export interface LeaseWorkspace {
  lease: Lease;
  project: Pick<Project, "id" | "title" | "slug" | "category" | "status"> | null;
  creator: Pick<Profile, "id" | "display_name" | "headline"> | null;
  operator: Pick<Profile, "id" | "display_name" | "headline"> | null;
  agreements: LeaseAgreement[];
  current: LeaseAgreement | null;
  items: HandoverItem[];
  events: Array<LeaseEvent & { actor_name: string | null }>;
  role: "creator" | "operator" | "admin";
}

/** Everything the lease workspace needs. RLS returns nothing to anyone but the two parties and admins. */
export async function getLeaseWorkspace(leaseId: string, userId: string, isAdmin: boolean): Promise<LeaseWorkspace | null> {
  if (!/^[0-9a-f-]{36}$/i.test(leaseId)) return null;
  const supabase = await createClient();
  const { data: lease } = await supabase.from("leases").select("*").eq("id", leaseId).maybeSingle();
  if (!lease) return null;
  const l = lease as Lease;
  const role = l.creator_id === userId ? "creator" : l.operator_id === userId ? "operator" : isAdmin ? "admin" : null;
  if (!role) return null;

  const [project, people, agreements, items, events] = await Promise.all([
    supabase.from("projects").select("id, title, slug, category, status").eq("id", l.project_id).maybeSingle(),
    supabase.from("profiles_public").select("id, display_name, headline").in("id", [l.creator_id, l.operator_id]),
    supabase.from("lease_agreements").select("*").eq("lease_id", l.id).order("version", { ascending: false }),
    supabase.from("lease_handover_items").select("*").eq("lease_id", l.id).order("sort_order").order("created_at"),
    supabase.from("lease_events").select("*").eq("lease_id", l.id).order("created_at", { ascending: false }).limit(200),
  ]);

  const byId = new Map(((people.data ?? []) as Pick<Profile, "id" | "display_name" | "headline">[]).map((p) => [p.id, p]));
  const allAgreements = (agreements.data ?? []) as LeaseAgreement[];

  return {
    lease: l,
    project: (project.data as LeaseWorkspace["project"]) ?? null,
    creator: byId.get(l.creator_id) ?? null,
    operator: byId.get(l.operator_id) ?? null,
    agreements: allAgreements,
    current: allAgreements.find((a) => a.agreement_status !== "superseded") ?? null,
    items: (items.data ?? []) as HandoverItem[],
    events: ((events.data ?? []) as LeaseEvent[]).map((e) => ({
      ...e,
      actor_name: e.actor_id ? (byId.get(e.actor_id)?.display_name ?? "Administrator") : null,
    })),
    role,
  };
}

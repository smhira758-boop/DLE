import "server-only";
import { siteConfig } from "@/config/site";
import { createClient } from "@/lib/supabase/server";
import { attachCreators, type ListingWithCreator } from "@/lib/queries/marketplace";
import type { MarketplaceListing } from "@/types/domain";

export interface Recommendation {
  listing: ListingWithCreator;
  reasons: string[];
}

const norm = (s: string) => s.trim().toLowerCase();

/**
 * Pro concierge matches: published listings scored against the operator's private
 * preferences (skills against the listing's required skills and tech stack, and the
 * monthly budget against fixed rent). Excludes the member's own listings and projects
 * they already applied to. Read with the member's own session, so RLS applies.
 */
export async function getRecommendationsFor(userId: string, limit = 3): Promise<Recommendation[]> {
  const supabase = await createClient();
  let listingsQuery = supabase
    .from("marketplace_listings")
    .select("*")
    .neq("creator_id", userId)
    .order("published_at", { ascending: false })
    .limit(60);
  if (!siteConfig.showDemoData) listingsQuery = listingsQuery.eq("is_demo", false);

  const [{ data: prefs }, { data: listings }, { data: applied }] = await Promise.all([
    supabase.from("operator_prefs").select("skills, budget_monthly").eq("user_id", userId).maybeSingle(),
    listingsQuery,
    supabase.from("applications").select("project_id").eq("operator_id", userId).neq("status", "withdrawn"),
  ]);
  const appliedIds = new Set((applied ?? []).map((a) => a.project_id));
  const candidates = ((listings ?? []) as MarketplaceListing[]).filter((l) => !appliedIds.has(l.id));
  if (!candidates.length) return [];

  const { data: details } = await supabase
    .from("projects")
    .select("id, required_skills, tech_stack")
    .in(
      "id",
      candidates.map((c) => c.id),
    );
  const skillsBy = new Map(
    (details ?? []).map((d) => [d.id, new Map([...(d.required_skills ?? []), ...(d.tech_stack ?? [])].map((s) => [norm(s), s]))]),
  );
  const mySkills = (prefs?.skills ?? []).map(norm);
  const budget = prefs?.budget_monthly == null ? null : Number(prefs.budget_monthly);

  const scored = candidates.map((l, index) => {
    const reasons: string[] = [];
    let score = 0;
    const theirs = skillsBy.get(l.id) ?? new Map<string, string>();
    const shared = mySkills.filter((s) => theirs.has(s)).map((s) => theirs.get(s)!);
    if (shared.length) {
      score += shared.length * 2;
      reasons.push(`Matches your skills: ${shared.slice(0, 3).join(", ")}`);
    }
    if (budget !== null && l.pricing_model === "fixed" && l.amount != null && Number(l.amount) <= budget) {
      score += 1;
      reasons.push("Rent fits your monthly budget");
    }
    return { l, score, reasons, index };
  });
  // Best match first; among equals, the newest listing.
  scored.sort((a, b) => b.score - a.score || a.index - b.index);
  const top = scored.filter((s) => s.score > 0).slice(0, limit);
  const withCreators = await attachCreators(
    supabase,
    top.map((t) => t.l),
  );
  return top.map((t, i) => ({ listing: withCreators[i]!, reasons: t.reasons }));
}

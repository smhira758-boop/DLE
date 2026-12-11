import "server-only";
import { unstable_rethrow } from "next/navigation";
import { siteConfig } from "@/config/site";
import { isSupabaseConfigured } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";
import { PAGE_SIZE, type MarketplaceFilters } from "@/lib/queries/marketplace-params";
import type { MarketplaceListing, ProjectCategory } from "@/types/domain";

export interface ListingWithCreator extends MarketplaceListing {
  creator_name: string;
  /** The creator currently holds Pro (shows the Pro badge). */
  creator_is_pro: boolean;
}

export interface SearchResult {
  listings: ListingWithCreator[];
  total: number;
  pageCount: number;
  error: string | null;
}

export async function attachCreators(
  supabase: Awaited<ReturnType<typeof createClient>>,
  rows: MarketplaceListing[],
): Promise<ListingWithCreator[]> {
  const ids = [...new Set(rows.map((r) => r.creator_id))];
  if (!ids.length) return [];
  const [{ data }, pros] = await Promise.all([
    supabase.from("profiles_public").select("id, display_name").in("id", ids),
    supabase.rpc("pro_user_ids", { p_user_ids: ids }),
  ]);
  const names = new Map((data ?? []).map((p: { id: string; display_name: string }) => [p.id, p.display_name]));
  const proIds = new Set((pros.data as string[] | null) ?? []);
  return rows.map((r) => ({ ...r, creator_name: names.get(r.creator_id) || "Creator", creator_is_pro: proIds.has(r.creator_id) }));
}

export async function searchListings(filters: MarketplaceFilters): Promise<SearchResult> {
  if (!isSupabaseConfigured()) return { listings: [], total: 0, pageCount: 0, error: null };
  const supabase = await createClient();

  let query = supabase.from("marketplace_listings").select("*", { count: "exact" });

  if (!siteConfig.showDemoData) query = query.eq("is_demo", false);
  if (filters.q) {
    const term = `%${filters.q}%`;
    query = query.or(`title.ilike.${term},tagline.ilike.${term},description.ilike.${term}`);
  }
  if (filters.category) query = query.eq("category", filters.category);
  if (filters.model) query = query.eq("pricing_model", filters.model);
  if (filters.duration === "custom") query = query.eq("allows_custom_duration", true);
  else if (filters.duration) query = query.contains("available_durations", [Number(filters.duration)]);
  if (filters.min !== null) query = query.gte("amount", filters.min);
  if (filters.max !== null) query = query.lte("amount", filters.max);

  if (filters.sort === "price_asc") query = query.order("amount", { ascending: true, nullsFirst: false });
  else if (filters.sort === "price_desc") query = query.order("amount", { ascending: false, nullsFirst: false });
  query = query.order("published_at", { ascending: false, nullsFirst: false }).order("id");

  const from = (filters.page - 1) * PAGE_SIZE;
  const { data, count, error } = await query.range(from, from + PAGE_SIZE - 1);

  if (error) {
    // Requesting a page past the end returns a range error; treat it as empty.
    if (error.code === "PGRST103") return { listings: [], total: count ?? 0, pageCount: Math.ceil((count ?? 0) / PAGE_SIZE), error: null };
    console.error("[marketplace] search failed", error.code, error.message);
    return { listings: [], total: 0, pageCount: 0, error: "We could not load projects right now. Please try again." };
  }

  const total = count ?? 0;
  return {
    listings: await attachCreators(supabase, (data ?? []) as MarketplaceListing[]),
    total,
    pageCount: Math.ceil(total / PAGE_SIZE),
    error: null,
  };
}

export async function getFeaturedListings(limit = 3): Promise<ListingWithCreator[]> {
  if (!isSupabaseConfigured()) return [];
  try {
    const supabase = await createClient();
    let query = supabase.from("marketplace_listings").select("*");
    if (!siteConfig.showDemoData) query = query.eq("is_demo", false);
    const { data } = await query.order("published_at", { ascending: false, nullsFirst: false }).limit(limit);
    return attachCreators(supabase, (data ?? []) as MarketplaceListing[]);
  } catch (e) {
    // Let Next.js framework signals (dynamic rendering, redirects) through; only real failures are logged.
    unstable_rethrow(e);
    console.error("[marketplace] featured failed", e);
    return [];
  }
}

export async function getCategoryCounts(): Promise<Record<ProjectCategory, number>> {
  const counts: Record<ProjectCategory, number> = { saas: 0, web_app: 0, tool: 0 };
  if (!isSupabaseConfigured()) return counts;
  try {
    const supabase = await createClient();
    await Promise.all(
      (Object.keys(counts) as ProjectCategory[]).map(async (category) => {
        let q = supabase.from("marketplace_listings").select("id", { count: "exact", head: true }).eq("category", category);
        if (!siteConfig.showDemoData) q = q.eq("is_demo", false);
        const { count } = await q;
        counts[category] = count ?? 0;
      }),
    );
  } catch (e) {
    unstable_rethrow(e);
    console.error("[marketplace] counts failed", e);
  }
  return counts;
}

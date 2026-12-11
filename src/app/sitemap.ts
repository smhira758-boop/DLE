import type { MetadataRoute } from "next";
import { createClient } from "@supabase/supabase-js";
import { siteConfig } from "@/config/site";
import { getSupabaseEnv } from "@/lib/env";

export const revalidate = 3600;

const STATIC = ["", "/marketplace", "/how-it-works", "/for-creators", "/for-operators", "/pricing", "/trust", "/legal/terms", "/legal/privacy"];

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const entries: MetadataRoute.Sitemap = STATIC.map((path) => ({
    url: `${siteConfig.url}${path}`,
    changeFrequency: path === "/marketplace" ? "daily" : "monthly",
    priority: path === "" ? 1 : path === "/marketplace" ? 0.9 : 0.5,
  }));

  const env = getSupabaseEnv();
  if (!env) return entries;
  try {
    // Anonymous client: only published listings are readable, and demo data is excluded.
    const supabase = createClient(env.url, env.anonKey, { auth: { persistSession: false } });
    const { data } = await supabase
      .from("marketplace_listings")
      .select("slug, published_at")
      .eq("is_demo", false)
      .order("published_at", { ascending: false })
      .limit(5000);
    for (const row of (data ?? []) as Array<{ slug: string; published_at: string | null }>) {
      entries.push({
        url: `${siteConfig.url}/projects/${row.slug}`,
        lastModified: row.published_at ?? undefined,
        changeFrequency: "weekly",
        priority: 0.7,
      });
    }
  } catch (error) {
    console.error("[sitemap] could not load listings", error);
  }
  return entries;
}

import "server-only";
import { cache } from "react";
import { siteConfig } from "@/config/site";
import { isSupabaseConfigured } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";
import type { ListingWithCreator } from "@/lib/queries/marketplace";
import type { MarketplaceListing } from "@/types/domain";

export interface PublicProfile {
  id: string;
  handle: string;
  display_name: string;
  headline: string | null;
  bio: string | null;
  avatar_url: string | null;
  website_url: string | null;
  niches: string[];
  is_creator: boolean;
  is_operator: boolean;
  created_at: string;
  is_pro: boolean;
}

/**
 * A member's public profile by handle, through get_public_profile(): only public
 * columns, and nothing at all for unknown or suspended handles.
 */
export const getPublicProfile = cache(async (handle: string): Promise<PublicProfile | null> => {
  if (!isSupabaseConfigured() || !/^[A-Za-z0-9_]{3,24}$/.test(handle)) return null;
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("get_public_profile", { p_handle: handle });
  if (error) {
    console.error("[profiles] public profile", error.message);
    return null;
  }
  const row = (data as PublicProfile[] | null)?.[0];
  return row ?? null;
});

export async function listPublishedByCreator(profile: PublicProfile): Promise<ListingWithCreator[]> {
  const supabase = await createClient();
  let q = supabase
    .from("marketplace_listings")
    .select("*")
    .eq("creator_id", profile.id)
    .order("published_at", { ascending: false })
    .limit(24);
  if (!siteConfig.showDemoData) q = q.eq("is_demo", false);
  const { data } = await q;
  return ((data ?? []) as MarketplaceListing[]).map((l) => ({
    ...l,
    creator_name: profile.display_name,
    creator_is_pro: profile.is_pro,
  }));
}

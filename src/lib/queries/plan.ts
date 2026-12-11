import "server-only";
import { cache } from "react";
import { getSessionUser } from "@/lib/auth/session";
import { effectivePlan, type Plan } from "@/lib/plans";
import { createClient } from "@/lib/supabase/server";

export interface ViewerPlan {
  plan: Plan;
  /** The plan on record, even if it has lapsed (for "your Basic plan ended on …"). */
  recordedPlan: Plan;
  status: string | null;
  periodEnd: string | null;
}

const FREE: ViewerPlan = { plan: "free", recordedPlan: "free", status: null, periodEnd: null };

/** The signed-in member's plan, read from their own entitlements row (RLS: owner only). Cached per request. */
export const getPlan = cache(async (): Promise<ViewerPlan> => {
  const user = await getSessionUser();
  if (!user) return FREE;
  const supabase = await createClient();
  const { data } = await supabase
    .from("entitlements")
    .select("plan, status, current_period_end")
    .eq("user_id", user.id)
    .maybeSingle();
  if (!data) return FREE;
  const recorded = data.plan === "basic" || data.plan === "pro" ? data.plan : "free";
  return { plan: effectivePlan(data), recordedPlan: recorded, status: data.status, periodEnd: data.current_period_end };
});

/** Public counter for the pricing page. */
export async function getProSeatsLeft(): Promise<number | null> {
  try {
    const supabase = await createClient();
    const { data, error } = await supabase.rpc("pro_seats_left");
    if (error || typeof data !== "number") return null;
    return data;
  } catch {
    return null;
  }
}

/** Which of these members hold Pro (for badges). */
export async function getProUserIds(ids: string[]): Promise<Set<string>> {
  const unique = [...new Set(ids)].slice(0, 200);
  if (!unique.length) return new Set();
  try {
    const supabase = await createClient();
    const { data } = await supabase.rpc("pro_user_ids", { p_user_ids: unique });
    return new Set((data as string[] | null) ?? []);
  } catch {
    return new Set();
  }
}

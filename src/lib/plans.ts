/**
 * Plans and what each one unlocks. The single source of truth for the UI; the same
 * rules are enforced by the database (supabase/migrations/20261208000400_plans.sql),
 * which is the real lock. The UI only uses these to show hints and upgrade prompts.
 */

export const PLANS = ["free", "basic", "pro"] as const;
export type Plan = (typeof PLANS)[number];
export type PaidPlan = Exclude<Plan, "free">;

export const PRO_SEAT_LIMIT = 15;

export const PLAN_META: Record<Plan, { name: string; price: string; period: string; summary: string }> = {
  free: { name: "Free", price: "$0", period: "forever", summary: "Look around before you commit to anything." },
  basic: { name: "Basic", price: "$29", period: "per month", summary: "Make deals: publish listings and apply to operate." },
  pro: {
    name: "Pro",
    price: "$99",
    period: "per 3 months",
    summary: `Concierge matches and priority review. Limited to ${PRO_SEAT_LIMIT} members.`,
  },
};

export const FEATURES = {
  browse: "Browse and search every published listing",
  profile: "Public profile, settings and onboarding",
  save_projects: "Save projects to a watchlist",
  draft_listings: "Create and edit draft listings",
  metric_flags: "See which metrics a listing reports and its Verified badges",
  submit_listing: "Submit listings for review and publish them",
  apply: "Send applications to operate a project",
  metric_values: "See metric values on published listings",
  lease_workspace: "Lease workspace: terms, handover and notes",
  recommendations: "“Recommended for you” matches, shown first on your dashboard",
  priority_review: "Priority review: your listings go first in the review queue",
  pro_badge: "Pro badge on your profile and listings",
  priority_support: "Priority support",
} as const;
export type Feature = keyof typeof FEATURES;

/** What each plan adds on top of the plan below it. */
const PLAN_ADDS: Record<Plan, Feature[]> = {
  free: ["browse", "profile", "save_projects", "draft_listings", "metric_flags"],
  basic: ["submit_listing", "apply", "metric_values", "lease_workspace"],
  pro: ["recommendations", "priority_review", "pro_badge", "priority_support"],
};

/** Everything each plan unlocks, cumulative. */
export const PLAN_FEATURES: Record<Plan, Feature[]> = {
  free: [...PLAN_ADDS.free],
  basic: [...PLAN_ADDS.free, ...PLAN_ADDS.basic],
  pro: [...PLAN_ADDS.free, ...PLAN_ADDS.basic, ...PLAN_ADDS.pro],
};

/** For the pricing table: the plan's own additions, after "Everything in <previous>". */
export function planHighlights(plan: Plan): { includesPrevious: Plan | null; features: Feature[] } {
  const previous = plan === "pro" ? "basic" : plan === "basic" ? "free" : null;
  return { includesPrevious: previous, features: PLAN_ADDS[plan] };
}

/** Never blocked by plan, whatever happens to a subscription. */
export const ALWAYS_FREE = [
  "Accepting or declining applications you received",
  "Working in a lease you are already part of, even if your plan ends",
  "Reading your own data and notifications, and deleting your account",
] as const;

const RANK: Record<Plan, number> = { free: 0, basic: 1, pro: 2 };

export function atLeast(plan: Plan, min: Plan) {
  return RANK[plan] >= RANK[min];
}

export function can(feature: Feature, plan: Plan) {
  return PLAN_FEATURES[plan].includes(feature);
}

/** The cheapest plan that unlocks a feature. */
export function requiredPlan(feature: Feature): Plan {
  return PLANS.find((p) => can(feature, p)) ?? "pro";
}

export function isPlan(value: unknown): value is Plan {
  return typeof value === "string" && (PLANS as readonly string[]).includes(value);
}

export interface EntitlementRow {
  plan: string;
  status: string;
  current_period_end: string | null;
}

/** Mirrors public._plan_of(): paid plans count only while active/trialing and not past their end. */
export function effectivePlan(row: EntitlementRow | null | undefined, now: Date = new Date()): Plan {
  if (!row || !isPlan(row.plan)) return "free";
  if (row.status !== "active" && row.status !== "trialing") return "free";
  if (row.current_period_end && new Date(row.current_period_end) <= now) return "free";
  return row.plan;
}

/** Postgres raises 'PLAN_REQUIRED:<plan>' (42501) when a paid action is attempted without the plan. */
export function planRequiredFromError(error: { message?: string; code?: string } | null | undefined): PaidPlan | null {
  const match = /PLAN_REQUIRED:(basic|pro)/.exec(error?.message ?? "");
  return match ? (match[1] as PaidPlan) : null;
}

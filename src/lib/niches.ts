/**
 * Niches members can pick during onboarding and on listings.
 * Must match public.allowed_niches() in supabase/migrations — a DB test checks both lists.
 */
export const NICHES = [
  { value: "saas", label: "SaaS" },
  { value: "ecommerce", label: "E-commerce" },
  { value: "marketing", label: "Marketing" },
  { value: "ai", label: "AI" },
  { value: "developer_tools", label: "Developer tools" },
  { value: "productivity", label: "Productivity" },
  { value: "education", label: "Education" },
  { value: "finance", label: "Finance" },
  { value: "health", label: "Health" },
  { value: "creator_economy", label: "Creator economy" },
  { value: "media", label: "Media" },
  { value: "local_services", label: "Local services" },
] as const;

export type Niche = (typeof NICHES)[number]["value"];

export const NICHE_VALUES = NICHES.map((n) => n.value) as [Niche, ...Niche[]];

export const MAX_NICHES = 3;

const labels = new Map<string, string>(NICHES.map((n) => [n.value, n.label]));

export function nicheLabel(value: string): string {
  return labels.get(value) ?? value;
}

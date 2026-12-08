import type { PricingModel, ProjectCategory } from "@/types/domain";

export const PAGE_SIZE = 12;

export type SortOption = "newest" | "price_asc" | "price_desc";
export type DurationFilter = "1" | "3" | "6" | "12" | "custom";

export interface MarketplaceFilters {
  q: string;
  category: ProjectCategory | null;
  model: PricingModel | null;
  duration: DurationFilter | null;
  min: number | null;
  max: number | null;
  sort: SortOption;
  page: number;
}

type RawParams = Record<string, string | string[] | undefined>;

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

const CATEGORIES: ProjectCategory[] = ["saas", "web_app", "tool"];
const MODELS: PricingModel[] = ["fixed", "revenue_share", "hybrid"];
const DURATIONS: DurationFilter[] = ["1", "3", "6", "12", "custom"];
const SORTS: SortOption[] = ["newest", "price_asc", "price_desc"];

/** Remove characters that have meaning in PostgREST filter syntax or LIKE patterns. */
export function sanitizeSearch(input: string | undefined | null) {
  return (input ?? "")
    .replace(/[%_*,()\\"']/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 80);
}

function parseAmount(v: string | undefined) {
  if (!v) return null;
  const n = Number(v);
  return Number.isFinite(n) && n >= 0 && n <= 1e9 ? Math.floor(n) : null;
}

export function parseMarketplaceParams(params: RawParams): MarketplaceFilters {
  const category = first(params.category) as ProjectCategory | undefined;
  const model = first(params.model) as PricingModel | undefined;
  const duration = first(params.duration) as DurationFilter | undefined;
  const sort = first(params.sort) as SortOption | undefined;
  let min = parseAmount(first(params.min));
  let max = parseAmount(first(params.max));
  if (min !== null && max !== null && min > max) [min, max] = [max, min];
  const page = Math.max(1, Math.min(500, Number.parseInt(first(params.page) ?? "1", 10) || 1));

  return {
    q: sanitizeSearch(first(params.q)),
    category: category && CATEGORIES.includes(category) ? category : null,
    model: model && MODELS.includes(model) ? model : null,
    duration: duration && DURATIONS.includes(duration) ? duration : null,
    min,
    max,
    sort: sort && SORTS.includes(sort) ? sort : "newest",
    page,
  };
}

export function filtersToSearchParams(filters: Partial<MarketplaceFilters>) {
  const sp = new URLSearchParams();
  if (filters.q) sp.set("q", filters.q);
  if (filters.category) sp.set("category", filters.category);
  if (filters.model) sp.set("model", filters.model);
  if (filters.duration) sp.set("duration", filters.duration);
  if (filters.min !== null && filters.min !== undefined) sp.set("min", String(filters.min));
  if (filters.max !== null && filters.max !== undefined) sp.set("max", String(filters.max));
  if (filters.sort && filters.sort !== "newest") sp.set("sort", filters.sort);
  if (filters.page && filters.page > 1) sp.set("page", String(filters.page));
  return sp;
}

export function hasActiveFilters(f: MarketplaceFilters) {
  return Boolean(f.q || f.category || f.model || f.duration || f.min !== null || f.max !== null);
}

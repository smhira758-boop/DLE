"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition, type ReactNode } from "react";
import { ChevronDown, Search, SlidersHorizontal, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/field";
import { CATEGORY_LABELS, PRICING_MODEL_LABELS } from "@/lib/labels";
import {
  filtersToSearchParams,
  hasActiveFilters,
  type MarketplaceFilters,
} from "@/lib/queries/marketplace-params";
import { cn } from "@/lib/utils";

const CATEGORY_OPTIONS = [
  ["", "All categories"],
  ["saas", `${CATEGORY_LABELS.saas}s`],
  ["web_app", `${CATEGORY_LABELS.web_app}s`],
  ["tool", "Tools & utilities"],
] as const;

const MODEL_OPTIONS = [
  ["", "Any model"],
  ["fixed", PRICING_MODEL_LABELS.fixed],
  ["revenue_share", PRICING_MODEL_LABELS.revenue_share],
  ["hybrid", PRICING_MODEL_LABELS.hybrid],
] as const;

const DURATION_OPTIONS = [
  ["", "Any duration"],
  ["1", "1 month"],
  ["3", "3 months"],
  ["6", "6 months"],
  ["12", "12 months"],
  ["custom", "Custom duration"],
] as const;

export function MarketplaceShell({
  filters,
  total,
  children,
}: {
  filters: MarketplaceFilters;
  total: number;
  children: ReactNode;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [pending, startTransition] = useTransition();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [q, setQ] = useState(filters.q);
  const [lastQ, setLastQ] = useState(filters.q);
  if (filters.q !== lastQ) {
    // URL changed (e.g. "clear all" or back button): reflect it in the input.
    setLastQ(filters.q);
    setQ(filters.q);
  }

  const navigate = (patch: Partial<MarketplaceFilters>) => {
    const next = { ...filters, ...patch, page: patch.page ?? 1 };
    const qs = filtersToSearchParams(next).toString();
    startTransition(() => router.push(qs ? `${pathname}?${qs}` : pathname, { scroll: false }));
  };

  // Debounced search.
  const navigateRef = useRef(navigate);
  useEffect(() => {
    navigateRef.current = navigate;
  });
  useEffect(() => {
    if (q.trim() === filters.q) return;
    const t = setTimeout(() => navigateRef.current({ q: q.trim() }), 400);
    return () => clearTimeout(t);
  }, [q, filters.q]);

  const active = hasActiveFilters(filters);

  const filterPanel = (idPrefix: string) => (
    <FilterPanel
      idPrefix={idPrefix}
      filters={filters}
      onChange={navigate}
      onClear={() => {
        setQ("");
        startTransition(() => router.push(pathname, { scroll: false }));
      }}
      active={active}
    />
  );

  return (
    <div className="grid gap-8 lg:grid-cols-[260px_1fr] lg:gap-10">
      <aside className="hidden lg:block" aria-label="Filters">
        <div className="sticky top-24">{filterPanel("desktop")}</div>
      </aside>

      <div className="min-w-0">
        <form
          role="search"
          onSubmit={(e) => {
            e.preventDefault();
            navigate({ q: q.trim() });
          }}
          className="relative"
        >
          <label htmlFor="marketplace-search" className="sr-only">
            Search projects
          </label>
          <Search className="pointer-events-none absolute top-1/2 left-4 size-[18px] -translate-y-1/2 text-muted" aria-hidden />
          <Input
            id="marketplace-search"
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search by name or description"
            className="h-11 rounded-[10px] pr-4 pl-11 text-[15px]"
            maxLength={80}
            autoComplete="off"
          />
        </form>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-muted" aria-live="polite">
            {pending ? "Updating…" : `${total} ${total === 1 ? "project" : "projects"}`}
          </p>
          <div className="flex items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              className="lg:hidden"
              icon={<SlidersHorizontal />}
              onClick={() => setDrawerOpen(true)}
              aria-expanded={drawerOpen}
            >
              Filters{active ? " ·  on" : ""}
            </Button>
            <label htmlFor="marketplace-sort" className="sr-only">
              Sort projects
            </label>
            <div className="relative">
              <select
                id="marketplace-sort"
                value={filters.sort}
                onChange={(e) => navigate({ sort: e.target.value as MarketplaceFilters["sort"] })}
                className="h-9 appearance-none rounded-[10px] border border-line-strong bg-surface pr-9 pl-4 text-[13px] text-ink transition-colors hover:border-ink/30 focus:border-amalfi focus:ring-3 focus:ring-amalfi/15 focus:outline-none"
              >
                <option value="newest">Newest first</option>
                <option value="price_asc">Lowest lease price</option>
                <option value="price_desc">Highest lease price</option>
              </select>
              <ChevronDown className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-muted" aria-hidden />
            </div>
          </div>
        </div>

        <div
          className={cn("mt-6 transition-opacity duration-200", pending && "pointer-events-none opacity-55")}
          aria-busy={pending}
        >
          {children}
        </div>
      </div>

      {drawerOpen ? (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Filters">
          <button
            type="button"
            className="absolute inset-0 bg-ink/40"
            aria-label="Close filters"
            onClick={() => setDrawerOpen(false)}
          />
          <div className="absolute inset-x-0 bottom-0 max-h-[85dvh] overflow-y-auto rounded-t-[20px] bg-background p-5 pb-8 animate-fade-up">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-base font-semibold">Filters</h2>
              <button
                type="button"
                className="inline-flex size-9 items-center justify-center rounded-full hover:bg-mist"
                onClick={() => setDrawerOpen(false)}
                aria-label="Close filters"
              >
                <X className="size-5" />
              </button>
            </div>
            {filterPanel("mobile")}
            <Button className="mt-6 w-full" size="lg" variant="brand" onClick={() => setDrawerOpen(false)}>
              Show {total} {total === 1 ? "project" : "projects"}
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function FilterPanel({
  idPrefix,
  filters,
  onChange,
  onClear,
  active,
}: {
  idPrefix: string;
  filters: MarketplaceFilters;
  onChange: (patch: Partial<MarketplaceFilters>) => void;
  onClear: () => void;
  active: boolean;
}) {
  const [min, setMin] = useState(filters.min?.toString() ?? "");
  const [max, setMax] = useState(filters.max?.toString() ?? "");
  const key = `${filters.min}-${filters.max}`;
  const [lastKey, setLastKey] = useState(key);
  if (key !== lastKey) {
    setLastKey(key);
    setMin(filters.min?.toString() ?? "");
    setMax(filters.max?.toString() ?? "");
  }

  const applyPrice = () => {
    const toNum = (v: string) => (v.trim() === "" ? null : Math.max(0, Math.floor(Number(v)) || 0));
    onChange({ min: toNum(min), max: toNum(max) });
  };

  return (
    <div className="space-y-7">
      <fieldset>
        <legend className="mb-3 text-[13px] font-semibold text-ink">Category</legend>
        <div className="space-y-1">
          {CATEGORY_OPTIONS.map(([value, label]) => (
            <RadioRow
              key={value || "all"}
              name={`${idPrefix}-category`}
              id={`${idPrefix}-category-${value || "all"}`}
              label={label}
              checked={(filters.category ?? "") === value}
              onChange={() => onChange({ category: (value || null) as MarketplaceFilters["category"] })}
            />
          ))}
        </div>
      </fieldset>

      <div className="space-y-1.5">
        <label htmlFor={`${idPrefix}-model`} className="text-[13px] font-semibold text-ink">
          Lease model
        </label>
        <Select
          id={`${idPrefix}-model`}
          value={filters.model ?? ""}
          onChange={(e) => onChange({ model: (e.target.value || null) as MarketplaceFilters["model"] })}
          className="py-2 text-sm"
        >
          {MODEL_OPTIONS.map(([v, l]) => (
            <option key={v} value={v}>
              {l}
            </option>
          ))}
        </Select>
      </div>

      <div className="space-y-1.5">
        <label htmlFor={`${idPrefix}-duration`} className="text-[13px] font-semibold text-ink">
          Lease duration
        </label>
        <Select
          id={`${idPrefix}-duration`}
          value={filters.duration ?? ""}
          onChange={(e) => onChange({ duration: (e.target.value || null) as MarketplaceFilters["duration"] })}
          className="py-2 text-sm"
        >
          {DURATION_OPTIONS.map(([v, l]) => (
            <option key={v} value={v}>
              {l}
            </option>
          ))}
        </Select>
      </div>

      <fieldset>
        <legend className="mb-1.5 text-[13px] font-semibold text-ink">Fixed rent per period</legend>
        <p className="mb-3 text-xs leading-relaxed text-muted">Applies to fixed and hybrid listings.</p>
        <form
          className="flex items-center gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            applyPrice();
          }}
        >
          <label htmlFor={`${idPrefix}-min`} className="sr-only">
            Minimum rent
          </label>
          <Input
            id={`${idPrefix}-min`}
            inputMode="numeric"
            placeholder="Min"
            value={min}
            onChange={(e) => setMin(e.target.value.replace(/[^\d]/g, ""))}
            onBlur={applyPrice}
            className="py-2 text-sm"
          />
          <span className="text-muted" aria-hidden>
            –
          </span>
          <label htmlFor={`${idPrefix}-max`} className="sr-only">
            Maximum rent
          </label>
          <Input
            id={`${idPrefix}-max`}
            inputMode="numeric"
            placeholder="Max"
            value={max}
            onChange={(e) => setMax(e.target.value.replace(/[^\d]/g, ""))}
            onBlur={applyPrice}
            className="py-2 text-sm"
          />
          <button type="submit" className="sr-only">
            Apply price range
          </button>
        </form>
      </fieldset>

      <Button variant="ghost" size="sm" onClick={onClear} disabled={!active} icon={<X />} className="-ml-2">
        Clear all filters
      </Button>
    </div>
  );
}

function RadioRow({
  id,
  name,
  label,
  checked,
  onChange,
}: {
  id: string;
  name: string;
  label: string;
  checked: boolean;
  onChange: () => void;
}) {
  return (
    <label
      htmlFor={id}
      className={cn(
        "flex cursor-pointer items-center justify-between rounded-[10px] px-3 py-2 text-sm transition-colors hover:bg-mist has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-amalfi/30",
        checked ? "bg-surface font-medium text-ink shadow-[var(--shadow-card)] ring-1 ring-line" : "text-ink-soft",
      )}
    >
      <span>{label}</span>
      <input id={id} type="radio" name={name} checked={checked} onChange={onChange} className="sr-only" />
      {checked ? <span className="size-1.5 rounded-full bg-amalfi" aria-hidden /> : null}
    </label>
  );
}

/** Marketplace page heading, shared with the route's loading state so it appears instantly. */
export function MarketplaceHeader() {
  return (
    <header className="max-w-3xl pb-8">
      <p className="eyebrow">Marketplace</p>
      <h1 className="mt-2 text-[28px] leading-tight font-semibold tracking-tight text-ink sm:text-[32px]">
        Explore projects to operate
      </h1>
      <p className="mt-2 max-w-2xl text-[15px] leading-relaxed text-muted">
        Every listing has been reviewed before publication. Figures marked creator reported have not been independently
        checked.
      </p>
    </header>
  );
}

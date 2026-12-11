import Link from "next/link";
import type { ReactNode } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { avatarHue, initials } from "@/lib/format";
import { cn } from "@/lib/utils";

/**
 * Initials on a colour derived from the member's id, so the same person always looks the same.
 * Pass `id` wherever it is known; otherwise the name seeds the colour.
 */
export function Avatar({
  name,
  id,
  size = "md",
  className,
}: {
  name: string | null | undefined;
  id?: string | null;
  size?: "sm" | "md" | "lg";
  className?: string;
}) {
  const sizes = { sm: "size-7 text-[13px]", md: "size-9 text-[13px]", lg: "size-12 text-sm" };
  const hue = avatarHue(id || name);
  return (
    <span
      aria-hidden
      style={{ backgroundColor: `hsl(${hue} 55% 90%)`, color: `hsl(${hue} 60% 24%)` }}
      className={cn("inline-flex shrink-0 items-center justify-center rounded-full font-semibold", sizes[size], className)}
    >
      {initials(name)}
    </span>
  );
}

export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
  className,
}: {
  eyebrow?: ReactNode;
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-wrap items-end justify-between gap-4 pb-6", className)}>
      <div className="min-w-0 max-w-2xl space-y-2">
        {eyebrow ? <div className="eyebrow">{eyebrow}</div> : null}
        <h1 className="text-[28px] leading-tight font-semibold tracking-tight text-ink sm:text-[32px]">{title}</h1>
        {description ? <p className="text-[15px] leading-relaxed text-muted">{description}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  );
}

export function Stat({ label, value, hint, href }: { label: string; value: ReactNode; hint?: ReactNode; href?: string }) {
  const inner = (
    <>
      <dt className="text-[13px] text-muted">{label}</dt>
      <dd className="mt-2 text-[28px] leading-none font-semibold tracking-tight text-ink tabular-nums">{value}</dd>
      {hint ? <dd className="mt-2 text-xs text-muted">{hint}</dd> : null}
    </>
  );
  const cls = "block rounded-[var(--radius-card)] border border-line bg-surface p-4 transition-shadow hover:shadow-[var(--shadow-hover)]";
  return href ? (
    <Link href={href} className={cn(cls, "hover:border-ink/25")}>
      {inner}
    </Link>
  ) : (
    <div className={cls}>{inner}</div>
  );
}

export function DefinitionList({ items, className }: { items: Array<{ label: string; value: ReactNode }>; className?: string }) {
  return (
    <dl className={cn("divide-y divide-line", className)}>
      {items.map((item) => (
        <div key={item.label} className="grid gap-1 py-3 sm:grid-cols-[minmax(0,200px)_1fr] sm:gap-6">
          <dt className="text-[13px] text-muted">{item.label}</dt>
          <dd className="text-sm text-ink">{item.value}</dd>
        </div>
      ))}
    </dl>
  );
}

export function Pagination({
  page,
  pageCount,
  hrefFor,
  className,
}: {
  page: number;
  pageCount: number;
  hrefFor: (page: number) => string;
  className?: string;
}) {
  if (pageCount <= 1) return null;
  const pages = Array.from({ length: pageCount }, (_, i) => i + 1).filter(
    (p) => p === 1 || p === pageCount || Math.abs(p - page) <= 1,
  );
  const linkCls =
    "inline-flex h-9 min-w-9 items-center justify-center rounded-full px-3 text-sm text-ink-soft transition-colors hover:bg-mist";
  return (
    <nav aria-label="Pagination" className={cn("flex items-center justify-center gap-1", className)}>
      {page > 1 ? (
        <Link href={hrefFor(page - 1)} className={linkCls} aria-label="Previous page" rel="prev">
          <ChevronLeft className="size-4" />
        </Link>
      ) : null}
      {pages.map((p, i) => (
        <span key={p} className="flex items-center gap-1">
          {i > 0 && p - pages[i - 1]! > 1 ? <span className="px-1 text-muted">…</span> : null}
          <Link
            href={hrefFor(p)}
            aria-current={p === page ? "page" : undefined}
            className={cn(linkCls, p === page && "bg-ink font-medium text-white hover:bg-ink")}
          >
            {p}
          </Link>
        </span>
      ))}
      {page < pageCount ? (
        <Link href={hrefFor(page + 1)} className={linkCls} aria-label="Next page" rel="next">
          <ChevronRight className="size-4" />
        </Link>
      ) : null}
    </nav>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn("skeleton", className)} aria-hidden />;
}

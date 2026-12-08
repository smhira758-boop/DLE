import Link from "next/link";
import { cn } from "@/lib/utils";

export function StatusTabs({
  tabs,
  active,
  hrefFor,
  label,
}: {
  tabs: Array<{ value: string; label: string; count?: number }>;
  active: string;
  hrefFor: (value: string) => string;
  label: string;
}) {
  return (
    <nav aria-label={label} className="-mx-1 mb-6 flex gap-1 overflow-x-auto border-b border-line px-1">
      {tabs.map((t) => (
        <Link
          key={t.value}
          href={hrefFor(t.value)}
          aria-current={t.value === active ? "page" : undefined}
          className={cn(
            "-mb-px flex items-center gap-2 border-b-2 px-3 py-2.5 text-sm whitespace-nowrap transition-colors",
            t.value === active ? "border-amalfi font-medium text-ink" : "border-transparent text-muted hover:text-ink",
          )}
        >
          {t.label}
          {typeof t.count === "number" ? (
            <span className="rounded-full bg-mist px-1.5 text-xs text-ink-soft tabular-nums">{t.count}</span>
          ) : null}
        </Link>
      ))}
    </nav>
  );
}

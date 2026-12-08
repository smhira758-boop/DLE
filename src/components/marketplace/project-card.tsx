import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { ProjectCover } from "@/components/project/project-cover";
import { DemoBadge, OwnershipReviewedBadge } from "@/components/project/review-badges";
import { formatDurations, formatLeasePrice } from "@/lib/format";
import { PRICING_MODEL_LABELS, categoryLabel, stageLabel } from "@/lib/labels";
import type { ListingWithCreator } from "@/lib/queries/marketplace";
import { cn } from "@/lib/utils";

export function ProjectCard({ listing, priority, className }: { listing: ListingWithCreator; priority?: boolean; className?: string }) {
  const price = formatLeasePrice(listing);
  return (
    <article
      className={cn(
        "group relative flex flex-col overflow-hidden rounded-[var(--radius-card)] border border-line bg-surface shadow-[var(--shadow-card)] transition-[border-color,box-shadow] duration-200 hover:border-ink/25 hover:shadow-[var(--shadow-raised)]",
        className,
      )}
    >
      <ProjectCover
        title={listing.title}
        category={listing.category}
        coverPath={listing.cover_path}
        priority={priority}
        className="aspect-[16/10] border-b border-line"
      />
      <div className="flex flex-1 flex-col p-5">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted">
          <span className="font-medium text-ink-soft">{categoryLabel(listing.category)}</span>
          <span aria-hidden>·</span>
          <span>{stageLabel(listing.project_stage)}</span>
        </div>
        <h3 className="mt-2 text-[17px] leading-snug font-semibold tracking-tight text-ink">
          <Link
            href={`/projects/${listing.slug}`}
            className="after:absolute after:inset-0 after:content-[''] focus-visible:outline-none group-has-[:focus-visible]:underline"
          >
            {listing.title}
          </Link>
        </h3>
        <p className="mt-1.5 line-clamp-2 text-sm leading-relaxed text-muted">{listing.tagline}</p>

        <div className="mt-auto pt-5">
          <div className="flex items-end justify-between gap-3 border-t border-line pt-4">
            <div className="min-w-0">
              <p className="text-[15px] font-semibold text-ink tabular-nums">{price.primary}</p>
              {price.secondary ? <p className="text-xs text-muted">{price.secondary}</p> : null}
            </div>
            <span className="shrink-0 rounded-full border border-line px-2.5 py-0.5 text-xs text-ink-soft">
              {PRICING_MODEL_LABELS[listing.pricing_model]}
            </span>
          </div>
          <p className="mt-2 text-xs text-muted">
            <span className="text-ink-soft">Durations:</span>{" "}
            {formatDurations(listing.available_durations, listing.allows_custom_duration)}
          </p>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-1.5">
              {listing.ownership_evidence_reviewed ? <OwnershipReviewedBadge /> : null}
              {listing.is_demo ? <DemoBadge /> : null}
            </div>
            <span className="inline-flex items-center gap-1 text-[13px] font-medium text-amalfi">
              View project <ArrowUpRight className="size-3.5 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
            </span>
          </div>
        </div>
      </div>
    </article>
  );
}

export function ProjectCardSkeleton() {
  return (
    <div className="overflow-hidden rounded-[var(--radius-card)] border border-line bg-surface">
      <div className="skeleton aspect-[16/10] rounded-none" />
      <div className="space-y-3 p-5">
        <div className="skeleton h-3 w-1/3" />
        <div className="skeleton h-5 w-2/3" />
        <div className="skeleton h-3 w-full" />
        <div className="skeleton h-3 w-4/5" />
        <div className="skeleton mt-6 h-5 w-1/2" />
      </div>
    </div>
  );
}

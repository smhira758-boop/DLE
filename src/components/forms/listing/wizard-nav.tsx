import Link from "next/link";
import { Check } from "lucide-react";
import { LISTING_STEPS, type ListingStepKey, type StepState } from "@/lib/listing-steps";
import { cn } from "@/lib/utils";

export function WizardNav({
  projectId,
  current,
  states,
}: {
  projectId: string | null;
  current: ListingStepKey;
  states: Record<ListingStepKey, StepState> | null;
}) {
  const index = LISTING_STEPS.findIndex((s) => s.key === current);
  const completeCount = states ? Object.values(states).filter((s) => s === "complete").length : 0;

  return (
    <nav aria-label="Listing steps" className="space-y-4">
      <div>
        <div className="flex items-baseline justify-between text-xs text-muted">
          <span>
            Step {index + 1} of {LISTING_STEPS.length}
          </span>
          {states ? <span>{completeCount} complete</span> : null}
        </div>
        <div className="mt-2 h-1 overflow-hidden rounded-full bg-mist" aria-hidden>
          <div className="h-full rounded-full bg-amalfi transition-[width] duration-300" style={{ width: `${((index + 1) / LISTING_STEPS.length) * 100}%` }} />
        </div>
      </div>
      <ol className="-mx-1 flex gap-1 overflow-x-auto px-1 pb-1 lg:mx-0 lg:flex-col lg:px-0">
        {LISTING_STEPS.map((step, i) => {
          const state = states?.[step.key];
          const isCurrent = step.key === current;
          const disabled = !projectId && step.key !== "basics";
          const marker = (
            <span
              className={cn(
                "flex size-6 shrink-0 items-center justify-center rounded-full border text-[11px] font-medium",
                state === "complete" && !isCurrent && "border-success/30 bg-success-soft text-success",
                isCurrent && "border-amalfi bg-amalfi text-white",
                !isCurrent && state !== "complete" && "border-line-strong bg-surface text-muted",
              )}
            >
              {state === "complete" && !isCurrent ? <Check className="size-3.5" strokeWidth={3} /> : i + 1}
            </span>
          );
          const content = (
            <>
              {marker}
              <span className="min-w-0">
                <span className="block whitespace-nowrap lg:whitespace-normal">
                  <span className="lg:hidden">{step.short}</span>
                  <span className="hidden lg:inline">{step.label}</span>
                </span>
                {state === "optional" ? <span className="hidden text-[11px] text-muted lg:block">Optional</span> : null}
              </span>
            </>
          );
          const cls = cn(
            "flex items-center gap-2.5 rounded-[10px] px-2.5 py-2 text-sm transition-colors",
            isCurrent ? "bg-surface font-medium text-ink shadow-[var(--shadow-card)] ring-1 ring-line" : "text-ink-soft",
            !disabled && !isCurrent && "hover:bg-mist hover:text-ink",
            disabled && "cursor-not-allowed opacity-50",
          );
          return (
            <li key={step.key} className="shrink-0">
              {disabled ? (
                <span className={cls} aria-disabled="true">
                  {content}
                </span>
              ) : (
                <Link
                  href={projectId ? `/creator/projects/${projectId}/edit?step=${step.key}` : "/creator/projects/new"}
                  className={cls}
                  aria-current={isCurrent ? "step" : undefined}
                >
                  {content}
                </Link>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

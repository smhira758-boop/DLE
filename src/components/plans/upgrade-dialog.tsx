"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { Check, Lock } from "lucide-react";
import { Button, buttonClasses } from "@/components/ui/button";
import { FEATURES, PLAN_META, planHighlights, type Feature, type PaidPlan } from "@/lib/plans";

/**
 * Explains what a paid plan unlocks and where to get it. Shown instead of letting a
 * locked action fail; the database refuses the action either way.
 */
export function UpgradeDialog({
  open,
  onClose,
  plan,
  feature,
}: {
  open: boolean;
  onClose: () => void;
  plan: PaidPlan;
  feature?: Feature;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  const meta = PLAN_META[plan];
  const { features } = planHighlights(plan);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      aria-labelledby={`${id}-title`}
      onClose={onClose}
      className="m-auto w-[min(92vw,460px)] rounded-[16px] border border-line bg-surface p-0 text-ink shadow-[var(--shadow-raised)] open:animate-fade-up"
    >
      <div className="space-y-5 p-6">
        <div className="space-y-1.5">
          <p className="flex items-center gap-1.5 text-[13px] font-medium text-amalfi">
            <Lock className="size-3.5" aria-hidden /> {meta.name} plan
          </p>
          <h2 id={`${id}-title`} className="text-lg font-semibold">
            {feature ? `${FEATURES[feature]} needs ${meta.name}` : `Upgrade to ${meta.name}`}
          </h2>
          <p className="text-[15px] text-muted">
            {meta.price} {meta.period}. {meta.summary}
          </p>
        </div>
        <ul className="space-y-2">
          {features.map((f) => (
            <li key={f} className="flex gap-2.5 text-[15px] text-ink-soft">
              <Check className="mt-1 size-4 shrink-0 text-success" strokeWidth={2.5} aria-hidden />
              {FEATURES[f]}
            </li>
          ))}
        </ul>
        <p className="text-[13px] text-muted">
          Payments are not live yet. Request access and we will switch your plan on by hand.
        </p>
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button variant="ghost" onClick={() => ref.current?.close()}>
            Not now
          </Button>
          <Link href="/pricing" className={buttonClasses("secondary")}>
            Compare plans
          </Link>
          <Link href={`/pricing/request?plan=${plan}`} className={buttonClasses("brand")}>
            Request access
          </Link>
        </div>
      </div>
    </dialog>
  );
}

/** A button that looks like the locked action and opens the upgrade dialog. */
export function UpgradeButton({
  plan,
  feature,
  children,
  variant = "brand",
  size = "md",
  icon,
  className,
}: {
  plan: PaidPlan;
  feature?: Feature;
  children: ReactNode;
  variant?: "primary" | "brand" | "secondary" | "ghost" | "subtle";
  size?: "sm" | "md" | "lg";
  icon?: ReactNode;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant={variant} size={size} icon={icon} className={className} onClick={() => setOpen(true)}>
        {children}
      </Button>
      <UpgradeDialog open={open} onClose={() => setOpen(false)} plan={plan} feature={feature} />
    </>
  );
}

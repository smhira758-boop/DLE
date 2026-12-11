"use client";

import { useState } from "react";
import { CircleCheck } from "lucide-react";
import { requestPlan } from "@/app/actions/plans";
import { Button, LinkButton } from "@/components/ui/button";
import { Field, Textarea } from "@/components/ui/field";
import { useFormAction } from "@/hooks/use-form-action";
import { PLAN_META, type PaidPlan } from "@/lib/plans";
import { cn } from "@/lib/utils";

export function PlanRequestForm({ initialPlan, proSeatsLeft }: { initialPlan: PaidPlan; proSeatsLeft: number | null }) {
  const [plan, setPlan] = useState<PaidPlan>(initialPlan);
  const [sent, setSent] = useState(false);
  const { pending, onSubmit, fieldError } = useFormAction(requestPlan, { onSuccess: () => setSent(true) });

  if (sent) {
    return (
      <div className="rounded-[16px] border border-success/20 bg-success-soft/60 p-8">
        <CircleCheck className="size-8 text-success" />
        <h2 className="mt-4 text-xl font-semibold text-ink">Request sent</h2>
        <p className="mt-2 max-w-lg text-[15px] leading-relaxed text-ink-soft">
          An administrator will switch on {PLAN_META[plan].name} and you will get a notification when it is active.
        </p>
        <LinkButton href="/dashboard" variant="secondary" className="mt-6">
          Back to dashboard
        </LinkButton>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="space-y-6" noValidate>
      <fieldset>
        <legend className="text-sm font-medium text-ink">Plan</legend>
        <div className="mt-2 grid gap-3 sm:grid-cols-2">
          {(["basic", "pro"] as const).map((p) => {
            const full = p === "pro" && proSeatsLeft === 0;
            return (
              <label
                key={p}
                className={cn(
                  "flex cursor-pointer items-start gap-3 rounded-[12px] border p-4 has-[:focus-visible]:outline-2",
                  plan === p ? "border-navy bg-mist/60" : "border-line",
                  full && "cursor-not-allowed opacity-60",
                )}
              >
                <input
                  type="radio"
                  name="plan"
                  value={p}
                  checked={plan === p}
                  disabled={full}
                  onChange={() => setPlan(p)}
                  className="mt-1 accent-navy"
                />
                <span>
                  <span className="block font-medium text-ink">
                    {PLAN_META[p].name} · {PLAN_META[p].price} {PLAN_META[p].period}
                  </span>
                  <span className="block text-[13px] text-muted">
                    {full ? "All Pro seats are taken" : PLAN_META[p].summary}
                  </span>
                </span>
              </label>
            );
          })}
        </div>
        {fieldError("plan") ? <p className="mt-2 text-[13px] text-danger">{fieldError("plan")}</p> : null}
      </fieldset>
      <Field
        id="message"
        label="Anything we should know?"
        optional
        error={fieldError("message")}
        hint="For example how you would like to pay, or what you plan to list or operate."
      >
        <Textarea id="message" name="message" rows={4} maxLength={1000} error={fieldError("message")} hasHint />
      </Field>
      <Button type="submit" variant="brand" pending={pending}>
        Send request
      </Button>
    </form>
  );
}

"use client";

import { useState } from "react";
import { adminSetPlan } from "@/app/actions/plans";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/field";
import { useFormAction } from "@/hooks/use-form-action";

/** Grant or change one member's plan. The database checks admin rights and the Pro seat cap. */
export function PlanGrantForm({ userId, defaultPlan = "basic" }: { userId: string; defaultPlan?: "free" | "basic" | "pro" }) {
  const [plan, setPlan] = useState(defaultPlan);
  const { pending, onSubmit, fieldError } = useFormAction(adminSetPlan);
  const idBase = `grant-${userId.slice(0, 8)}`;
  return (
    <form onSubmit={onSubmit} className="flex flex-wrap items-end gap-2" noValidate>
      <input type="hidden" name="user_id" value={userId} />
      <label className="space-y-1 text-[13px] text-muted" htmlFor={`${idBase}-plan`}>
        <span className="block">Plan</span>
        <Select id={`${idBase}-plan`} name="plan" value={plan} onChange={(e) => setPlan(e.target.value as typeof plan)} className="h-9 w-28">
          <option value="basic">Basic</option>
          <option value="pro">Pro</option>
          <option value="free">Free</option>
        </Select>
      </label>
      {plan !== "free" ? (
        <label className="space-y-1 text-[13px] text-muted" htmlFor={`${idBase}-months`}>
          <span className="block">Months</span>
          <Input
            id={`${idBase}-months`}
            name="months"
            type="number"
            min={1}
            max={36}
            defaultValue={plan === "pro" ? 3 : 1}
            key={plan}
            className="h-9 w-20"
            error={fieldError("months")}
          />
        </label>
      ) : null}
      <label className="min-w-40 flex-1 space-y-1 text-[13px] text-muted" htmlFor={`${idBase}-note`}>
        <span className="block">Note (audit log)</span>
        <Input id={`${idBase}-note`} name="note" maxLength={500} placeholder="e.g. Paid by bank transfer" className="h-9" />
      </label>
      <Button type="submit" variant="brand" size="sm" pending={pending} className="h-9">
        {plan === "free" ? "Set to Free" : "Grant"}
      </Button>
    </form>
  );
}

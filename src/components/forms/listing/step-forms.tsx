"use client";

import { useState, type ReactNode } from "react";
import { Button, LinkButton } from "@/components/ui/button";
import { Choice, Field, Input, Select, Textarea } from "@/components/ui/field";
import { useFormAction } from "@/hooks/use-form-action";
import type { ActionState } from "@/lib/actions";
import {
  CATEGORY_DESCRIPTIONS,
  CATEGORY_LABELS,
  INTERVAL_OPTIONS,
  PRICING_MODEL_DESCRIPTIONS,
  PRICING_MODEL_LABELS,
  STAGE_LABELS,
  STANDARD_DURATIONS,
} from "@/lib/labels";
import type { LeaseTerms, MetricKey, Project, ProjectMetric } from "@/types/domain";

type Action = (formData: FormData) => Promise<ActionState>;

export function StepFooter({ pending, back, submitLabel = "Save and continue", extra }: { pending: boolean; back?: string; submitLabel?: string; extra?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center gap-3 border-t border-line pt-6">
      <Button type="submit" variant="brand" pending={pending}>
        {submitLabel}
      </Button>
      {back ? (
        <LinkButton href={back} variant="ghost">
          Back
        </LinkButton>
      ) : null}
      {extra}
      <span className="ml-auto text-xs text-muted">Saved as a draft. Nothing is public until approved.</span>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Step 1
// ---------------------------------------------------------------------------
export function BasicsForm({ action, project }: { action: Action; project?: Pick<Project, "title" | "tagline" | "description" | "category" | "project_stage" | "website_url"> }) {
  const { pending, onSubmit, fieldError } = useFormAction(action);
  return (
    <form onSubmit={onSubmit} className="space-y-6" noValidate>
      <Field id="title" label="Project title" error={fieldError("title")}>
        <Input id="title" name="title" required minLength={3} maxLength={90} defaultValue={project?.title} error={fieldError("title")} />
      </Field>
      <Field id="tagline" label="Tagline" error={fieldError("tagline")} hint="One sentence describing what the product does and who it is for.">
        <Input id="tagline" name="tagline" required minLength={10} maxLength={160} defaultValue={project?.tagline} error={fieldError("tagline")} hasHint />
      </Field>
      <Field id="description" label="Description" error={fieldError("description")} hint="What it does, its main features, how it works and its current state. At least 80 characters.">
        <Textarea id="description" name="description" rows={8} required minLength={80} maxLength={6000} defaultValue={project?.description} error={fieldError("description")} hasHint />
      </Field>
      <fieldset>
        <legend className="mb-2 text-sm font-medium text-ink">Category</legend>
        <div className="grid gap-2 md:grid-cols-3">
          {(Object.keys(CATEGORY_LABELS) as Array<keyof typeof CATEGORY_LABELS>).map((c) => (
            <Choice
              key={c}
              id={`category-${c}`}
              type="radio"
              name="category"
              value={c}
              defaultChecked={(project?.category ?? "saas") === c}
              label={CATEGORY_LABELS[c]}
              description={CATEGORY_DESCRIPTIONS[c]}
            />
          ))}
        </div>
        {fieldError("category") ? <p className="mt-1.5 text-[13px] text-danger">{fieldError("category")}</p> : null}
      </fieldset>
      <div className="grid gap-6 md:grid-cols-2">
        <Field id="project_stage" label="Project stage" error={fieldError("project_stage")}>
          <Select id="project_stage" name="project_stage" defaultValue={project?.project_stage ?? "launched_pre_revenue"} error={fieldError("project_stage")}>
            {Object.entries(STAGE_LABELS).map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </Select>
        </Field>
        <Field id="website_url" label="Website" optional error={fieldError("website_url")}>
          <Input id="website_url" name="website_url" type="url" inputMode="url" placeholder="https://" defaultValue={project?.website_url ?? ""} error={fieldError("website_url")} />
        </Field>
      </div>
      <StepFooter pending={pending} submitLabel={project ? "Save and continue" : "Create draft and continue"} back={project ? undefined : "/creator/projects"} />
    </form>
  );
}

// ---------------------------------------------------------------------------
// Step 3
// ---------------------------------------------------------------------------
export function OperationsForm({ action, project, back }: { action: Action; project: Project; back: string }) {
  const { pending, onSubmit, fieldError } = useFormAction(action);
  return (
    <form onSubmit={onSubmit} className="space-y-6" noValidate>
      <Field id="operating_tasks" label="What the operator will do" error={fieldError("operating_tasks")} hint="The responsibilities and recurring tasks you expect an operator to take on.">
        <Textarea id="operating_tasks" name="operating_tasks" rows={5} required minLength={20} maxLength={3000} defaultValue={project.operating_tasks ?? ""} error={fieldError("operating_tasks")} hasHint />
      </Field>
      <div className="grid gap-6 md:grid-cols-2">
        <Field id="tech_stack" label="Tech stack" optional error={fieldError("tech_stack")} hint="Comma separated, e.g. Next.js, PostgreSQL, Stripe">
          <Input id="tech_stack" name="tech_stack" defaultValue={project.tech_stack.join(", ")} error={fieldError("tech_stack")} hasHint />
        </Field>
        <Field id="required_skills" label="Skills required" optional error={fieldError("required_skills")} hint="Comma separated, e.g. Customer support, SEO">
          <Input id="required_skills" name="required_skills" defaultValue={project.required_skills.join(", ")} error={fieldError("required_skills")} hasHint />
        </Field>
      </div>
      <Field id="target_audience" label="Target audience" optional error={fieldError("target_audience")}>
        <Textarea id="target_audience" name="target_audience" rows={2} maxLength={1000} defaultValue={project.target_audience ?? ""} error={fieldError("target_audience")} />
      </Field>
      <div className="grid gap-6 md:grid-cols-2">
        <Field id="time_commitment" label="Estimated time commitment" optional error={fieldError("time_commitment")}>
          <Input id="time_commitment" name="time_commitment" maxLength={200} placeholder="e.g. 10–15 hours per week" defaultValue={project.time_commitment ?? ""} error={fieldError("time_commitment")} />
        </Field>
      </div>
      <Field id="handover_support" label="Handover support you will provide" optional error={fieldError("handover_support")}>
        <Textarea id="handover_support" name="handover_support" rows={3} maxLength={2000} placeholder="e.g. Two walkthrough calls and four weeks of answering questions." defaultValue={project.handover_support ?? ""} error={fieldError("handover_support")} />
      </Field>
      <Field id="operating_costs" label="Operating costs and who pays them" optional error={fieldError("operating_costs")}>
        <Textarea id="operating_costs" name="operating_costs" rows={3} maxLength={2000} placeholder="Hosting, APIs, licenses, email delivery…" defaultValue={project.operating_costs ?? ""} error={fieldError("operating_costs")} />
      </Field>
      <Choice
        id="allow_multiple_operators"
        name="allow_multiple_operators"
        defaultChecked={project.allow_multiple_operators}
        label="Allow more than one operator at a time"
        description="Leave this off for the usual arrangement: one open lease per project."
      />
      <StepFooter pending={pending} back={back} />
    </form>
  );
}

// ---------------------------------------------------------------------------
// Step 4
// ---------------------------------------------------------------------------
export function MetricsForm({ action, metrics, back }: { action: Action; metrics: ProjectMetric[]; back: string }) {
  const { pending, onSubmit, fieldError } = useFormAction(action);
  const val = (k: MetricKey) => {
    const m = metrics.find((x) => x.metric === k);
    return m ? String(Number(m.value)) : "";
  };
  const currency = metrics.find((m) => m.currency)?.currency ?? "USD";
  const period = metrics.find((m) => m.period_note)?.period_note ?? "";
  return (
    <form onSubmit={onSubmit} className="space-y-6" noValidate>
      <div className="rounded-[12px] border border-[#eadb9c] bg-cream-soft px-4 py-3.5 text-sm leading-relaxed text-ink-soft">
        Every figure you enter is shown publicly as <span className="font-medium text-ink">Creator reported</span>. Leave a
        field empty to show it as <span className="font-medium text-ink">Not provided</span>. Only enter figures you can
        support with evidence if asked.
      </div>
      <div className="grid gap-6 md:grid-cols-2">
        <Field id="users" label="Users" optional error={fieldError("users")}>
          <Input id="users" name="users" inputMode="numeric" defaultValue={val("users")} error={fieldError("users")} />
        </Field>
        <Field id="monthly_visitors" label="Monthly visitors" optional error={fieldError("monthly_visitors")}>
          <Input id="monthly_visitors" name="monthly_visitors" inputMode="numeric" defaultValue={val("monthly_visitors")} error={fieldError("monthly_visitors")} />
        </Field>
        <Field id="monthly_revenue" label="Monthly revenue" optional error={fieldError("monthly_revenue")}>
          <Input id="monthly_revenue" name="monthly_revenue" inputMode="decimal" defaultValue={val("monthly_revenue")} error={fieldError("monthly_revenue")} />
        </Field>
        <Field id="monthly_expenses" label="Monthly expenses" optional error={fieldError("monthly_expenses")}>
          <Input id="monthly_expenses" name="monthly_expenses" inputMode="decimal" defaultValue={val("monthly_expenses")} error={fieldError("monthly_expenses")} />
        </Field>
        <Field id="currency" label="Currency for money figures" error={fieldError("currency")}>
          <Input id="currency" name="currency" maxLength={3} defaultValue={currency} className="uppercase" error={fieldError("currency")} />
        </Field>
        <Field id="period_note" label="Period or context" optional error={fieldError("period_note")}>
          <Input id="period_note" name="period_note" maxLength={200} placeholder="e.g. Average of the last 3 months" defaultValue={period} error={fieldError("period_note")} />
        </Field>
      </div>
      <StepFooter pending={pending} back={back} />
    </form>
  );
}

// ---------------------------------------------------------------------------
// Step 6
// ---------------------------------------------------------------------------
export function TermsForm({ action, terms, back }: { action: Action; terms: LeaseTerms | null; back: string }) {
  const { pending, onSubmit, fieldError } = useFormAction(action);
  const [model, setModel] = useState(terms?.pricing_model ?? "fixed");
  const [custom, setCustom] = useState(terms?.allows_custom_duration ?? false);
  const durations = terms?.available_durations ?? [3, 6, 12];
  const showFixed = model === "fixed" || model === "hybrid";
  const showShare = model === "revenue_share" || model === "hybrid";

  return (
    <form onSubmit={onSubmit} className="space-y-8" noValidate>
      <fieldset>
        <legend className="mb-2 text-sm font-medium text-ink">Pricing model</legend>
        <div className="grid gap-2 md:grid-cols-3">
          {(["fixed", "revenue_share", "hybrid"] as const).map((m) => (
            <Choice
              key={m}
              id={`pricing-${m}`}
              type="radio"
              name="pricing_model"
              value={m}
              checked={model === m}
              onChange={() => setModel(m)}
              label={PRICING_MODEL_LABELS[m]}
              description={PRICING_MODEL_DESCRIPTIONS[m]}
            />
          ))}
        </div>
      </fieldset>

      <div className="grid gap-6 md:grid-cols-3">
        {showFixed ? (
          <>
            <Field id="amount" label={model === "hybrid" ? "Fixed rent amount" : "Rent amount"} error={fieldError("amount")}>
              <Input id="amount" name="amount" inputMode="decimal" required defaultValue={terms?.amount != null ? String(Number(terms.amount)) : ""} error={fieldError("amount")} />
            </Field>
            <Field id="payment_interval" label="Paid" error={fieldError("payment_interval")}>
              <Select id="payment_interval" name="payment_interval" defaultValue={terms?.payment_interval ?? "monthly"} error={fieldError("payment_interval")}>
                {Object.entries(INTERVAL_OPTIONS).map(([v, l]) => (
                  <option key={v} value={v}>
                    {l}
                  </option>
                ))}
              </Select>
            </Field>
          </>
        ) : null}
        <Field id="currency" label="Currency" error={fieldError("currency")}>
          <Input id="currency" name="currency" maxLength={3} defaultValue={terms?.currency ?? "USD"} className="uppercase" error={fieldError("currency")} />
        </Field>
      </div>

      {showShare ? (
        <div className="grid gap-6 md:grid-cols-[200px_1fr]">
          <Field id="revenue_share_percent" label="Revenue share (%)" error={fieldError("revenue_share_percent")}>
            <Input id="revenue_share_percent" name="revenue_share_percent" inputMode="decimal" defaultValue={terms?.revenue_share_percent != null ? String(Number(terms.revenue_share_percent)) : ""} error={fieldError("revenue_share_percent")} />
          </Field>
          <Field id="revenue_definition" label="Which revenue is included" error={fieldError("revenue_definition")} hint="Be precise: e.g. subscription payments received from customers, before taxes and refunds.">
            <Textarea id="revenue_definition" name="revenue_definition" rows={3} maxLength={1500} defaultValue={terms?.revenue_definition ?? ""} error={fieldError("revenue_definition")} hasHint />
          </Field>
        </div>
      ) : null}

      <fieldset>
        <legend className="mb-2 text-sm font-medium text-ink">Lease durations offered</legend>
        <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
          {STANDARD_DURATIONS.map((d) => (
            <Choice
              key={d}
              id={`duration-${d}`}
              name="available_durations[]"
              value={String(d)}
              defaultChecked={durations.includes(d)}
              label={d === 1 ? "1 month" : `${d} months`}
            />
          ))}
        </div>
        {fieldError("available_durations") ? (
          <p className="mt-1.5 text-[13px] text-danger" role="alert">
            {fieldError("available_durations")}
          </p>
        ) : null}
        <Choice
          className="mt-2"
          id="allows_custom_duration"
          name="allows_custom_duration"
          checked={custom}
          onChange={(e) => setCustom(e.target.checked)}
          label="Open to a custom duration"
          description="Operators can propose a different length when they apply."
        />
        {custom ? (
          <Field id="custom_duration_note" label="Custom duration note" optional className="mt-4" error={fieldError("custom_duration_note")}>
            <Input id="custom_duration_note" name="custom_duration_note" maxLength={300} placeholder="e.g. Open to an initial 2-month trial" defaultValue={terms?.custom_duration_note ?? ""} error={fieldError("custom_duration_note")} />
          </Field>
        ) : null}
      </fieldset>

      <div className="grid gap-6 md:grid-cols-2">
        <Field id="included_expenses" label="Expenses you (the creator) will cover" optional error={fieldError("included_expenses")}>
          <Textarea id="included_expenses" name="included_expenses" rows={3} maxLength={1500} placeholder="e.g. Domain renewal" defaultValue={terms?.included_expenses ?? ""} error={fieldError("included_expenses")} />
        </Field>
        <Field id="excluded_expenses" label="Expenses the operator will cover" optional error={fieldError("excluded_expenses")}>
          <Textarea id="excluded_expenses" name="excluded_expenses" rows={3} maxLength={1500} placeholder="e.g. Hosting, advertising, support tools" defaultValue={terms?.excluded_expenses ?? ""} error={fieldError("excluded_expenses")} />
        </Field>
        <Field id="included_services" label="Services you include" optional error={fieldError("included_services")}>
          <Textarea id="included_services" name="included_services" rows={3} maxLength={1500} placeholder="e.g. Critical bug fixes during the first month" defaultValue={terms?.included_services ?? ""} error={fieldError("included_services")} />
        </Field>
        <Field id="conditions" label="Important conditions" optional error={fieldError("conditions")}>
          <Textarea id="conditions" name="conditions" rows={3} maxLength={3000} placeholder="e.g. No changes to pricing without agreement" defaultValue={terms?.conditions ?? ""} error={fieldError("conditions")} />
        </Field>
      </div>

      <p className="text-xs leading-relaxed text-muted">
        These are proposed terms. After you accept an operator, the final terms are recorded in your shared lease workspace.
        Ownership stays with you; a lease is not a sale.
      </p>
      <StepFooter pending={pending} back={back} />
    </form>
  );
}

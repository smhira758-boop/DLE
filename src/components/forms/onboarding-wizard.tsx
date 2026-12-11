"use client";

import { useState } from "react";
import { ArrowLeft, Briefcase, FolderKanban, Layers } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";
import { useFormAction } from "@/hooks/use-form-action";
import type { ActionState } from "@/lib/actions";
import { MAX_NICHES, NICHES } from "@/lib/niches";
import { cn } from "@/lib/utils";

type Role = "creator" | "operator" | "both";

const ROLES: { value: Role; title: string; body: string; Icon: typeof Briefcase }[] = [
  { value: "creator", title: "Creator", body: "I own a project and want an operator to run it.", Icon: FolderKanban },
  { value: "operator", title: "Operator", body: "I want to lease a project and grow it.", Icon: Briefcase },
  { value: "both", title: "Both", body: "I list my own projects and operate others.", Icon: Layers },
];

const STEP_TITLES = ["Your name and role", "Pick up to 3 niches", "A few details"] as const;

// Which step a server-side field error belongs to.
const FIELD_STEP: Record<string, number> = {
  display_name: 0,
  role: 0,
  niches: 1,
  skills: 2,
  hours_per_week: 2,
  budget_monthly: 2,
  project_url: 2,
};

export function OnboardingWizard({ action }: { action: (formData: FormData) => Promise<ActionState> }) {
  const [step, setStep] = useState(0);
  const [role, setRole] = useState<Role | null>(null);
  const [displayName, setDisplayName] = useState("");
  const [niches, setNiches] = useState<string[]>([]);
  const [localError, setLocalError] = useState<string | null>(null);

  const { pending, onSubmit, fieldError, state } = useFormAction(action);

  // When the server rejects a field from an earlier step, go back to that step (once per response).
  const errorStep =
    state && !state.ok && state.fieldErrors
      ? Math.min(...Object.keys(state.fieldErrors).map((k) => FIELD_STEP[k] ?? 2))
      : null;
  const [shownErrorFor, setShownErrorFor] = useState<typeof state>(null);
  if (errorStep !== null && state !== shownErrorFor) {
    setShownErrorFor(state);
    if (errorStep < step) setStep(errorStep);
  }

  const isOperator = role === "operator" || role === "both";
  const isCreator = role === "creator" || role === "both";

  function next() {
    const name = displayName.trim();
    if (step === 0 && (name.length < 2 || name.length > 40))
      return setLocalError("Choose a display name between 2 and 40 characters.");
    if (step === 0 && name.includes("@")) return setLocalError("Use a handle or first name, not an email address.");
    if (step === 0 && !role) return setLocalError("Choose how you will use DLE.");
    if (step === 1 && niches.length === 0) return setLocalError("Choose at least one niche.");
    setLocalError(null);
    setStep((s) => Math.min(s + 1, 2));
  }

  function toggleNiche(value: string) {
    setLocalError(null);
    setNiches((current) =>
      current.includes(value)
        ? current.filter((n) => n !== value)
        : current.length >= MAX_NICHES
          ? current
          : [...current, value],
    );
  }

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-7">
      <div>
        <p className="text-[13px] font-medium text-muted">Step {step + 1} of 3</p>
        <div className="mt-2 grid grid-cols-3 gap-1.5" aria-hidden>
          {[0, 1, 2].map((i) => (
            <span key={i} className={cn("h-1 rounded-full", i <= step ? "bg-amalfi" : "bg-line")} />
          ))}
        </div>
        <h2 className="mt-5 text-lg font-semibold text-ink">{STEP_TITLES[step]}</h2>
      </div>

      {/* Step 1: role. Every step stays mounted so values survive going back. */}
      <div hidden={step !== 0} className="space-y-6">
        <Field
          id="display_name"
          label="Display name"
          error={fieldError("display_name")}
          hint="Public: other members see this. Use a handle or your first name."
        >
          <Input
            id="display_name"
            name="display_name"
            required
            minLength={2}
            maxLength={40}
            autoComplete="nickname"
            value={displayName}
            onChange={(e) => {
              setDisplayName(e.target.value);
              setLocalError(null);
            }}
            error={fieldError("display_name")}
            hasHint
          />
        </Field>
        <fieldset className="space-y-3">
          <legend className="mb-1 text-sm font-medium text-ink">How will you use DLE?</legend>
          {ROLES.map(({ value, title, body, Icon }) => (
            <label
              key={value}
              className={cn(
                "flex cursor-pointer items-start gap-3 rounded-[12px] border p-4 transition-colors has-[:focus-visible]:ring-3 has-[:focus-visible]:ring-amalfi/20",
                role === value ? "border-amalfi bg-amalfi-soft/60" : "border-line bg-surface hover:border-ink/30",
              )}
            >
              <input
                type="radio"
                name="role"
                value={value}
                checked={role === value}
                onChange={() => {
                  setRole(value);
                  setLocalError(null);
                }}
                className="sr-only"
              />
              <Icon
                className={cn("mt-0.5 size-5 shrink-0", role === value ? "text-amalfi" : "text-muted")}
                aria-hidden
              />
              <span>
                <span className="block text-sm font-medium text-ink">{title}</span>
                <span className="block text-[13px] leading-relaxed text-muted">{body}</span>
              </span>
            </label>
          ))}
          {fieldError("role") ? (
            <p className="text-[13px] text-danger" role="alert">
              {fieldError("role")}
            </p>
          ) : null}
        </fieldset>
      </div>

      {/* Step 2: niches */}
      <fieldset hidden={step !== 1}>
        <legend className="mb-3 text-[13px] text-muted">
          We use these to match{" "}
          {isOperator && isCreator
            ? "you with projects and operators"
            : isCreator
              ? "your projects with operators"
              : "you with projects"}
          .{" "}
          <span className="font-medium text-ink">
            {niches.length}/{MAX_NICHES} chosen
          </span>
        </legend>
        <div className="flex flex-wrap gap-2">
          {NICHES.map((n) => {
            const checked = niches.includes(n.value);
            const disabled = !checked && niches.length >= MAX_NICHES;
            return (
              <label
                key={n.value}
                className={cn(
                  "inline-flex cursor-pointer items-center rounded-full border px-3.5 py-1.5 text-sm transition-colors has-[:focus-visible]:ring-3 has-[:focus-visible]:ring-amalfi/20",
                  checked
                    ? "border-amalfi bg-amalfi text-white"
                    : "border-line bg-surface text-ink hover:border-ink/30",
                  disabled && "cursor-not-allowed opacity-45 hover:border-line",
                )}
              >
                <input
                  type="checkbox"
                  name="niches[]"
                  value={n.value}
                  checked={checked}
                  disabled={disabled}
                  onChange={() => toggleNiche(n.value)}
                  className="sr-only"
                />
                {n.label}
              </label>
            );
          })}
        </div>
        {fieldError("niches") ? (
          <p className="mt-3 text-[13px] text-danger" role="alert">
            {fieldError("niches")}
          </p>
        ) : null}
      </fieldset>

      {/* Step 3: details for the chosen role(s) */}
      <div hidden={step !== 2} className="space-y-5">
        {isOperator ? (
          <>
            <Field
              id="skills"
              label="Your skills"
              error={fieldError("skills")}
              hint="Separate with commas, e.g. SEO, paid ads, customer support. Up to 15."
            >
              <Input id="skills" name="skills" maxLength={700} error={fieldError("skills")} hasHint />
            </Field>
            <div className="grid gap-5 sm:grid-cols-2">
              <Field id="hours_per_week" label="Hours per week" error={fieldError("hours_per_week")}>
                <Input
                  id="hours_per_week"
                  name="hours_per_week"
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={80}
                  step={1}
                  error={fieldError("hours_per_week")}
                />
              </Field>
              <Field
                id="budget_monthly"
                label="Monthly budget (USD)"
                error={fieldError("budget_monthly")}
                hint="What you could spend on a lease each month. 0 is fine."
              >
                <Input
                  id="budget_monthly"
                  name="budget_monthly"
                  type="number"
                  inputMode="decimal"
                  min={0}
                  step="any"
                  error={fieldError("budget_monthly")}
                  hasHint
                />
              </Field>
            </div>
          </>
        ) : null}
        {isCreator ? (
          <Field
            id="project_url"
            label="Your project's URL"
            error={fieldError("project_url")}
            hint="We create a private draft listing from it. Nothing is published until you submit it for review."
          >
            <Input
              id="project_url"
              name="project_url"
              type="url"
              inputMode="url"
              placeholder="https://"
              maxLength={500}
              error={fieldError("project_url")}
              hasHint
            />
          </Field>
        ) : null}
      </div>

      {localError ? (
        <p className="text-[13px] text-danger" role="alert">
          {localError}
        </p>
      ) : null}

      <div className="flex items-center justify-between gap-3">
        {step > 0 ? (
          <Button type="button" variant="ghost" onClick={() => setStep((s) => s - 1)} disabled={pending}>
            <ArrowLeft className="size-4" aria-hidden />
            Back
          </Button>
        ) : (
          <span />
        )}
        {step < 2 ? (
          <Button type="button" variant="brand" size="lg" onClick={next}>
            Continue
          </Button>
        ) : (
          <Button type="submit" variant="brand" size="lg" pending={pending}>
            Finish
          </Button>
        )}
      </div>
    </form>
  );
}

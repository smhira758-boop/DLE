"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Choice, Field, Input, Textarea } from "@/components/ui/field";
import { useFormAction } from "@/hooks/use-form-action";
import type { ActionState } from "@/lib/actions";
import { MAX_NICHES, NICHES } from "@/lib/niches";
import { cn } from "@/lib/utils";
import type { OperatorPrefs, PrivateProfile, Profile } from "@/types/domain";

type Action = (formData: FormData) => Promise<ActionState>;

function NichePicker({ name, initial, error }: { name: string; initial: string[]; error?: string }) {
  const [chosen, setChosen] = useState<string[]>(initial);
  return (
    <fieldset>
      <legend className="mb-2 flex w-full items-baseline justify-between text-sm font-medium text-ink">
        <span>Niches</span>
        <span className="text-xs font-normal text-muted">
          {chosen.length}/{MAX_NICHES}
        </span>
      </legend>
      <div className="flex flex-wrap gap-2">
        {NICHES.map((n) => {
          const checked = chosen.includes(n.value);
          const disabled = !checked && chosen.length >= MAX_NICHES;
          return (
            <label
              key={n.value}
              className={cn(
                "inline-flex cursor-pointer items-center rounded-full border px-3 py-1 text-[13px] transition-colors has-[:focus-visible]:ring-3 has-[:focus-visible]:ring-amalfi/20",
                checked ? "border-amalfi bg-amalfi text-white" : "border-line bg-surface text-ink hover:border-ink/30",
                disabled && "cursor-not-allowed opacity-45 hover:border-line",
              )}
            >
              <input
                type="checkbox"
                name={`${name}[]`}
                value={n.value}
                checked={checked}
                disabled={disabled}
                onChange={() =>
                  setChosen((c) => (c.includes(n.value) ? c.filter((x) => x !== n.value) : [...c, n.value]))
                }
                className="sr-only"
              />
              {n.label}
            </label>
          );
        })}
      </div>
      {error ? (
        <p className="mt-2 text-[13px] text-danger" role="alert">
          {error}
        </p>
      ) : null}
    </fieldset>
  );
}

/** Public profile: everything here is visible to anyone. */
export function ProfileForm({ action, profile }: { action: Action; profile: Profile | null }) {
  const { pending, onSubmit, fieldError } = useFormAction(action);
  return (
    <form onSubmit={onSubmit} className="space-y-6" noValidate>
      <fieldset>
        <legend className="mb-2 text-sm font-medium text-ink">Roles</legend>
        <div className="grid gap-2 sm:grid-cols-2">
          <Choice
            id="is_creator"
            name="is_creator"
            defaultChecked={profile?.is_creator ?? false}
            label="Creator"
            description="I list projects for operators to lease."
          />
          <Choice
            id="is_operator"
            name="is_operator"
            defaultChecked={profile?.is_operator ?? false}
            label="Operator"
            description="I lease and run projects."
          />
        </div>
        {fieldError("is_creator") ? (
          <p className="mt-2 text-[13px] text-danger" role="alert">
            {fieldError("is_creator")}
          </p>
        ) : null}
      </fieldset>
      <Field
        id="display_name"
        label="Display name"
        error={fieldError("display_name")}
        hint="How other members see you. Use a handle or first name if you prefer to stay anonymous."
      >
        <Input
          id="display_name"
          name="display_name"
          required
          minLength={2}
          maxLength={40}
          defaultValue={profile?.display_name ?? ""}
          error={fieldError("display_name")}
          hasHint
        />
      </Field>
      <NichePicker name="niches" initial={profile?.niches ?? []} error={fieldError("niches")} />
      <Field
        id="headline"
        label="Headline"
        optional
        error={fieldError("headline")}
        hint="Shown next to your name, e.g. “Product engineer, 6 years in B2B SaaS”."
      >
        <Input id="headline" name="headline" maxLength={160} defaultValue={profile?.headline ?? ""} error={fieldError("headline")} hasHint />
      </Field>
      <Field
        id="bio"
        label="About you"
        optional
        error={fieldError("bio")}
        hint="Visible on your public profile. Do not include phone numbers or addresses."
      >
        <Textarea id="bio" name="bio" rows={5} maxLength={2000} defaultValue={profile?.bio ?? ""} error={fieldError("bio")} hasHint />
      </Field>
      <div className="grid gap-6 sm:grid-cols-2">
        <Field id="region" label="Region" optional error={fieldError("region")}>
          <Input id="region" name="region" maxLength={80} placeholder="e.g. Western Europe" defaultValue={profile?.region ?? ""} error={fieldError("region")} />
        </Field>
        <Field id="website_url" label="Website or portfolio" optional error={fieldError("website_url")}>
          <Input
            id="website_url"
            name="website_url"
            type="url"
            inputMode="url"
            placeholder="https://"
            defaultValue={profile?.website_url ?? ""}
            error={fieldError("website_url")}
          />
        </Field>
      </div>
      <Button type="submit" variant="brand" size="lg" pending={pending}>
        Save profile
      </Button>
    </form>
  );
}

/** Private details: only the member and administrators can read these. */
export function PrivateDetailsForm({ action, details }: { action: Action; details: PrivateProfile | null }) {
  const { pending, onSubmit, fieldError } = useFormAction(action);
  return (
    <form onSubmit={onSubmit} className="space-y-6" noValidate>
      <div className="grid gap-6 sm:grid-cols-2">
        <Field id="legal_name" label="Legal name" optional error={fieldError("legal_name")}>
          <Input
            id="legal_name"
            name="legal_name"
            autoComplete="name"
            maxLength={120}
            defaultValue={details?.legal_name ?? ""}
            error={fieldError("legal_name")}
          />
        </Field>
        <Field id="phone" label="Phone" optional error={fieldError("phone")}>
          <Input
            id="phone"
            name="phone"
            type="tel"
            autoComplete="tel"
            maxLength={24}
            defaultValue={details?.phone ?? ""}
            error={fieldError("phone")}
          />
        </Field>
      </div>
      <Button type="submit" variant="secondary" pending={pending}>
        Save private details
      </Button>
    </form>
  );
}

/** What an operator is looking for. Private; used to match them with listings. */
export function OperatorPrefsForm({ action, prefs }: { action: Action; prefs: OperatorPrefs | null }) {
  const { pending, onSubmit, fieldError } = useFormAction(action);
  return (
    <form onSubmit={onSubmit} className="space-y-6" noValidate>
      <NichePicker name="niches" initial={prefs?.niches ?? []} error={fieldError("niches")} />
      <Field id="skills" label="Skills" optional error={fieldError("skills")} hint="Separate with commas. Up to 15.">
        <Input
          id="skills"
          name="skills"
          maxLength={700}
          defaultValue={(prefs?.skills ?? []).join(", ")}
          error={fieldError("skills")}
          hasHint
        />
      </Field>
      <div className="grid gap-6 sm:grid-cols-2">
        <Field id="hours_per_week" label="Hours per week" optional error={fieldError("hours_per_week")}>
          <Input
            id="hours_per_week"
            name="hours_per_week"
            type="number"
            inputMode="numeric"
            min={1}
            max={80}
            step={1}
            defaultValue={prefs?.hours_per_week ?? ""}
            error={fieldError("hours_per_week")}
          />
        </Field>
        <Field id="budget_monthly" label="Monthly budget (USD)" optional error={fieldError("budget_monthly")}>
          <Input
            id="budget_monthly"
            name="budget_monthly"
            type="number"
            inputMode="decimal"
            min={0}
            step="any"
            defaultValue={prefs?.budget_monthly ?? ""}
            error={fieldError("budget_monthly")}
          />
        </Field>
      </div>
      <Button type="submit" variant="secondary" pending={pending}>
        Save preferences
      </Button>
    </form>
  );
}

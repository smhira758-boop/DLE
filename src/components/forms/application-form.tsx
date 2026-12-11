"use client";

import { useState } from "react";
import { CircleCheck } from "lucide-react";
import { Button, LinkButton } from "@/components/ui/button";
import { Field, Select, Textarea, Input } from "@/components/ui/field";
import { submitApplication } from "@/app/actions/operator";
import { useFormAction } from "@/hooks/use-form-action";
import { UpgradeDialog } from "@/components/plans/upgrade-dialog";
import { formatDurationMonths } from "@/lib/format";

export function ApplicationForm({
  projectId,
  projectSlug,
  projectTitle,
  durations,
  allowsCustom,
}: {
  projectId: string;
  projectSlug: string;
  projectTitle: string;
  durations: number[];
  allowsCustom: boolean;
}) {
  const [submitted, setSubmitted] = useState(false);
  const [duration, setDuration] = useState(durations.length ? String([...durations].sort((a, b) => a - b)[0]) : "custom");
  const { pending, onSubmit, fieldError, upgrade, clearUpgrade } = useFormAction(submitApplication.bind(null, projectId), {
    onSuccess: () => {
      setSubmitted(true);
      window.scrollTo({ top: 0, behavior: "smooth" });
    },
  });

  if (submitted) {
    return (
      <div className="rounded-[16px] border border-success/20 bg-success-soft/60 p-8">
        <CircleCheck className="size-8 text-success" />
        <h2 className="mt-4 text-xl font-semibold text-ink">Application sent</h2>
        <p className="mt-2 max-w-lg text-[15px] leading-relaxed text-ink-soft">
          The creator of {projectTitle} has been notified. You can follow the status of your application from your
          operator workspace.
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <LinkButton href="/operator/applications" variant="brand">
            Track your application
          </LinkButton>
          <LinkButton href="/marketplace" variant="secondary">
            Keep exploring
          </LinkButton>
        </div>
      </div>
    );
  }

  const sorted = [...durations].sort((a, b) => a - b);
  const showCustomNote = duration === "custom";

  return (
    <form onSubmit={onSubmit} className="space-y-6" noValidate>
      {upgrade ? <UpgradeDialog open onClose={clearUpgrade} plan={upgrade} feature="apply" /> : null}
      <Field id="introduction" label="Short introduction" error={fieldError("introduction")} hint="Who you are and why this project interests you.">
        <Textarea id="introduction" name="introduction" rows={3} required minLength={20} maxLength={1500} error={fieldError("introduction")} hasHint />
      </Field>
      <Field id="experience" label="Relevant experience" error={fieldError("experience")} hint="Products you have run, skills you bring, results you can point to.">
        <Textarea id="experience" name="experience" rows={5} required minLength={20} maxLength={3000} error={fieldError("experience")} hasHint />
      </Field>
      <Field id="operating_plan" label="Operating plan" error={fieldError("operating_plan")} hint="How you would run the product in the first months: support, maintenance, marketing.">
        <Textarea id="operating_plan" name="operating_plan" rows={6} required minLength={20} maxLength={4000} error={fieldError("operating_plan")} hasHint />
      </Field>
      <Field id="intended_improvements" label="Intended improvements" optional error={fieldError("intended_improvements")}>
        <Textarea id="intended_improvements" name="intended_improvements" rows={4} maxLength={3000} error={fieldError("intended_improvements")} />
      </Field>

      <div className="grid gap-6 sm:grid-cols-2">
        <Field id="availability" label="Available time commitment" error={fieldError("availability")} hint="For example: 15 hours per week.">
          <Input id="availability" name="availability" required minLength={2} maxLength={200} error={fieldError("availability")} hasHint />
        </Field>
        <Field id="proposed_duration" label="Preferred lease duration" error={fieldError("proposed_duration")}>
          <Select
            id="proposed_duration"
            name="proposed_duration"
            value={duration}
            onChange={(e) => setDuration(e.target.value)}
            error={fieldError("proposed_duration")}
          >
            {sorted.map((d) => (
              <option key={d} value={String(d)}>
                {formatDurationMonths(d)}
              </option>
            ))}
            {allowsCustom || sorted.length === 0 ? <option value="custom">Custom duration</option> : null}
          </Select>
        </Field>
      </div>
      {showCustomNote ? (
        <Field id="proposed_duration_note" label="Describe the duration" error={fieldError("proposed_duration_note")}>
          <Input id="proposed_duration_note" name="proposed_duration_note" maxLength={300} placeholder="e.g. 2-month trial, then 12 months" error={fieldError("proposed_duration_note")} />
        </Field>
      ) : null}

      <Field id="message" label="Message to the creator" optional error={fieldError("message")}>
        <Textarea id="message" name="message" rows={3} maxLength={2000} error={fieldError("message")} />
      </Field>

      <p className="text-xs leading-relaxed text-muted">
        Do not include passwords, payment details or identity documents in your application.
      </p>
      <div className="flex flex-wrap items-center gap-3 border-t border-line pt-6">
        <Button type="submit" size="lg" pending={pending}>
          Submit application
        </Button>
        <LinkButton href={`/projects/${projectSlug}`} variant="ghost" size="lg">
          Cancel
        </LinkButton>
      </div>
    </form>
  );
}

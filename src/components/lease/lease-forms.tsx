"use client";

import { useState, useTransition } from "react";
import { Check, Plus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Textarea } from "@/components/ui/field";
import {
  acknowledgeLeaseTerms,
  addHandoverItem,
  addLeaseNote,
  setHandoverItem,
  updateLeaseDates,
  updateLeaseTerms,
} from "@/app/actions/lease";
import { useFormAction } from "@/hooks/use-form-action";
import { formatDateTime } from "@/lib/format";
import { INTERVAL_OPTIONS, PRICING_MODEL_LABELS, TERM_FIELD_LABELS } from "@/lib/labels";
import { cn } from "@/lib/utils";
import type { HandoverItem, PricingModel, TermsSnapshot } from "@/types/domain";

const TEXT_TERMS = [
  "responsibilities",
  "allowed_activities",
  "included_expenses",
  "excluded_expenses",
  "included_services",
  "support_arrangements",
  "handover_expectations",
  "renewal_conditions",
  "termination_conditions",
  "other_conditions",
] as const;

const num = (v: unknown) => (v === null || v === undefined || v === "" ? "" : String(Number(v)));

export function TermsEditor({ leaseId, terms, onDone }: { leaseId: string; terms: TermsSnapshot; onDone?: () => void }) {
  const [model, setModel] = useState<PricingModel>(terms.pricing_model ?? "fixed");
  const { pending, onSubmit, fieldError } = useFormAction(updateLeaseTerms.bind(null, leaseId), { onSuccess: () => onDone?.() });
  return (
    <form onSubmit={onSubmit} className="space-y-6" noValidate>
      <div className="grid gap-5 md:grid-cols-3">
        <Field id="t-pricing_model" label="Pricing model" error={fieldError("pricing_model")}>
          <Select id="t-pricing_model" name="pricing_model" value={model} onChange={(e) => setModel(e.target.value as PricingModel)}>
            {Object.entries(PRICING_MODEL_LABELS).map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </Select>
        </Field>
        <Field id="t-currency" label="Currency" error={fieldError("currency")}>
          <Input id="t-currency" name="currency" maxLength={3} defaultValue={terms.currency ?? "USD"} className="uppercase" error={fieldError("currency")} />
        </Field>
        <Field id="t-duration_months" label="Duration (months)" optional error={fieldError("duration_months")}>
          <Input id="t-duration_months" name="duration_months" inputMode="numeric" defaultValue={num(terms.duration_months)} error={fieldError("duration_months")} />
        </Field>
        {model !== "revenue_share" ? (
          <>
            <Field id="t-amount" label="Rent amount" error={fieldError("amount")}>
              <Input id="t-amount" name="amount" inputMode="decimal" defaultValue={num(terms.amount)} error={fieldError("amount")} />
            </Field>
            <Field id="t-payment_interval" label="Paid" error={fieldError("payment_interval")}>
              <Select id="t-payment_interval" name="payment_interval" defaultValue={terms.payment_interval ?? "monthly"}>
                {Object.entries(INTERVAL_OPTIONS).map(([v, l]) => (
                  <option key={v} value={v}>
                    {l}
                  </option>
                ))}
              </Select>
            </Field>
          </>
        ) : null}
        {model !== "fixed" ? (
          <Field id="t-revenue_share_percent" label="Revenue share (%)" error={fieldError("revenue_share_percent")}>
            <Input id="t-revenue_share_percent" name="revenue_share_percent" inputMode="decimal" defaultValue={num(terms.revenue_share_percent)} error={fieldError("revenue_share_percent")} />
          </Field>
        ) : null}
      </div>
      {model !== "fixed" ? (
        <Field id="t-revenue_definition" label="Revenue definition" error={fieldError("revenue_definition")}>
          <Textarea id="t-revenue_definition" name="revenue_definition" rows={2} maxLength={1500} defaultValue={terms.revenue_definition ?? ""} />
        </Field>
      ) : null}
      <Field id="t-duration_note" label="Duration notes" optional error={fieldError("duration_note")}>
        <Input id="t-duration_note" name="duration_note" maxLength={300} defaultValue={terms.duration_note ?? ""} />
      </Field>
      <div className="grid gap-5 md:grid-cols-2">
        {TEXT_TERMS.map((key) => (
          <Field key={key} id={`t-${key}`} label={TERM_FIELD_LABELS[key]!} optional error={fieldError(key)}>
            <Textarea id={`t-${key}`} name={key} rows={3} maxLength={3000} defaultValue={(terms[key] as string | null | undefined) ?? ""} error={fieldError(key)} />
          </Field>
        ))}
      </div>
      <p className="text-xs leading-relaxed text-muted">
        Saving creates a new version of the terms record. Earlier versions are kept, and both parties must acknowledge the new
        version.
      </p>
      <div className="flex flex-wrap gap-2">
        <Button type="submit" variant="brand" pending={pending}>
          Save new version
        </Button>
        {onDone ? (
          <Button variant="ghost" onClick={onDone} disabled={pending}>
            Cancel
          </Button>
        ) : null}
      </div>
    </form>
  );
}

export function TermsEditToggle({ leaseId, terms, disabled }: { leaseId: string; terms: TermsSnapshot; disabled?: boolean }) {
  const [open, setOpen] = useState(false);
  if (!open) {
    return (
      <Button variant="secondary" size="sm" onClick={() => setOpen(true)} disabled={disabled}>
        Propose changes
      </Button>
    );
  }
  return (
    <div className="mt-2 w-full rounded-[14px] border border-line bg-mist/40 p-5">
      <TermsEditor leaseId={leaseId} terms={terms} onDone={() => setOpen(false)} />
    </div>
  );
}

export function AcknowledgeButton({ leaseId, version }: { leaseId: string; version: number }) {
  const [pending, start] = useTransition();
  return (
    <Button
      variant="primary"
      size="sm"
      icon={<Check />}
      pending={pending}
      onClick={() =>
        start(async () => {
          try {
            const r = await acknowledgeLeaseTerms(leaseId, version);
            if (r?.ok) toast.success(r.message);
            else toast.error(r?.message ?? "Could not acknowledge.");
          } catch {
            toast.error("We could not reach the server. Please try again.");
          }
        })
      }
    >
      Acknowledge version {version}
    </Button>
  );
}

export function DatesForm({ leaseId, start, end, durationMonths, disabled }: { leaseId: string; start: string | null; end: string | null; durationMonths: number | null; disabled?: boolean }) {
  const [startDate, setStartDate] = useState(start ?? "");
  const [endDate, setEndDate] = useState(end ?? "");
  const { pending, onSubmit, fieldError } = useFormAction(updateLeaseDates.bind(null, leaseId));
  const suggest = () => {
    if (!startDate || !durationMonths) return;
    const d = new Date(`${startDate}T12:00:00`);
    d.setMonth(d.getMonth() + durationMonths);
    d.setDate(d.getDate() - 1);
    setEndDate(d.toISOString().slice(0, 10));
  };
  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      <div className="grid grid-cols-2 gap-3">
        <Field id="start_date" label="Intended start" error={fieldError("start_date")}>
          <Input id="start_date" name="start_date" type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} disabled={disabled} />
        </Field>
        <Field id="end_date" label="Intended end" error={fieldError("end_date")}>
          <Input id="end_date" name="end_date" type="date" value={endDate} min={startDate || undefined} onChange={(e) => setEndDate(e.target.value)} disabled={disabled} error={fieldError("end_date")} />
        </Field>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Button type="submit" variant="secondary" size="sm" pending={pending} disabled={disabled}>
          Save dates
        </Button>
        {durationMonths && startDate ? (
          <Button variant="ghost" size="sm" onClick={suggest} disabled={disabled}>
            Fill end date ({durationMonths} mo)
          </Button>
        ) : null}
      </div>
    </form>
  );
}

export function ChecklistItem({ leaseId, item, disabled }: { leaseId: string; item: HandoverItem & { completed_by_name?: string | null }; disabled?: boolean }) {
  const [pending, start] = useTransition();
  const [editing, setEditing] = useState(false);
  const [notes, setNotes] = useState(item.notes ?? "");
  const done = Boolean(item.completed_at);

  const run = (completed: boolean, n: string | null) =>
    start(async () => {
      try {
        const r = await setHandoverItem(leaseId, item.id, completed, n);
        if (r?.ok) {
          toast.success(r.message);
          setEditing(false);
        } else toast.error(r?.message ?? "Could not update the checklist.");
      } catch {
        toast.error("We could not reach the server. Please try again.");
      }
    });

  return (
    <li className="flex gap-3 px-5 py-4 sm:px-6">
      <button
        type="button"
        role="checkbox"
        aria-checked={done}
        aria-label={done ? `Reopen: ${item.title}` : `Mark complete: ${item.title}`}
        disabled={disabled || pending}
        onClick={() => run(!done, null)}
        className={cn(
          "mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-[6px] border transition-colors disabled:opacity-50",
          done ? "border-success bg-success text-white" : "border-line-strong bg-surface hover:border-amalfi",
        )}
      >
        {done ? <Check className="size-3.5" strokeWidth={3} /> : null}
      </button>
      <div className="min-w-0 flex-1">
        <p className={cn("text-sm font-medium", done ? "text-ink-soft line-through decoration-line-strong" : "text-ink")}>{item.title}</p>
        {item.description ? <p className="mt-0.5 text-[13px] leading-relaxed text-muted">{item.description}</p> : null}
        {done ? (
          <p className="mt-1 text-xs text-muted">
            Completed {formatDateTime(item.completed_at)}
            {item.completed_by_name ? ` by ${item.completed_by_name}` : ""}
          </p>
        ) : null}
        {editing ? (
          <div className="mt-3 space-y-2">
            <label htmlFor={`notes-${item.id}`} className="sr-only">
              Notes for {item.title}
            </label>
            <Textarea id={`notes-${item.id}`} rows={3} maxLength={2000} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Record what was agreed or transferred. Do not paste passwords or keys." />
            <div className="flex gap-2">
              <Button size="sm" variant="secondary" pending={pending} onClick={() => run(done, notes)}>
                Save notes
              </Button>
              <Button size="sm" variant="ghost" onClick={() => setEditing(false)} disabled={pending}>
                Cancel
              </Button>
            </div>
          </div>
        ) : (
          <>
            {item.notes ? <p className="prose-plain mt-2 rounded-[10px] bg-mist/70 px-3 py-2 text-[13px] text-ink-soft">{item.notes}</p> : null}
            {!disabled ? (
              <button type="button" onClick={() => setEditing(true)} className="mt-2 text-xs font-medium text-amalfi hover:underline">
                {item.notes ? "Edit notes" : "Add notes"}
              </button>
            ) : null}
          </>
        )}
      </div>
    </li>
  );
}

export function AddChecklistItem({ leaseId }: { leaseId: string }) {
  const [open, setOpen] = useState(false);
  const { pending, onSubmit, fieldError } = useFormAction(addHandoverItem.bind(null, leaseId), {
    resetOnSuccess: true,
    onSuccess: () => setOpen(false),
  });
  if (!open) {
    return (
      <Button variant="ghost" size="sm" icon={<Plus />} onClick={() => setOpen(true)}>
        Add checklist item
      </Button>
    );
  }
  return (
    <form onSubmit={onSubmit} className="w-full space-y-3" noValidate>
      <Field id="item-title" label="Title" error={fieldError("title")}>
        <Input id="item-title" name="title" maxLength={140} required error={fieldError("title")} />
      </Field>
      <Field id="item-description" label="Description" optional>
        <Input id="item-description" name="description" maxLength={600} />
      </Field>
      <div className="flex gap-2">
        <Button type="submit" size="sm" variant="brand" pending={pending}>
          Add item
        </Button>
        <Button size="sm" variant="ghost" onClick={() => setOpen(false)} disabled={pending}>
          Cancel
        </Button>
      </div>
    </form>
  );
}

export function NoteForm({ leaseId }: { leaseId: string }) {
  const { pending, onSubmit, fieldError } = useFormAction(addLeaseNote.bind(null, leaseId), { resetOnSuccess: true });
  return (
    <form onSubmit={onSubmit} className="space-y-2" noValidate>
      <label htmlFor="lease-note" className="sr-only">
        Add a note to the timeline
      </label>
      <Textarea id="lease-note" name="note" rows={3} maxLength={2000} placeholder="Add a note to the shared timeline…" error={fieldError("note")} />
      {fieldError("note") ? <p className="text-[13px] text-danger">{fieldError("note")}</p> : null}
      <Button type="submit" size="sm" variant="secondary" pending={pending}>
        Add note
      </Button>
    </form>
  );
}

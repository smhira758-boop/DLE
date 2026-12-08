"use client";

import { Button } from "@/components/ui/button";
import { Field, Select, Textarea } from "@/components/ui/field";
import { updateReport } from "@/app/actions/admin";
import { useFormAction } from "@/hooks/use-form-action";
import { REPORT_STATUS_LABELS } from "@/lib/labels";
import type { ReportStatus } from "@/types/domain";

export function ReportForm({ reportId, status, notes }: { reportId: string; status: ReportStatus; notes: string | null }) {
  const { pending, onSubmit, fieldError } = useFormAction(updateReport.bind(null, reportId));
  return (
    <form onSubmit={onSubmit} className="grid gap-3 md:grid-cols-[180px_1fr_auto] md:items-end" noValidate>
      <Field id={`status-${reportId}`} label="Status" error={fieldError("status")}>
        <Select id={`status-${reportId}`} name="status" defaultValue={status}>
          {Object.entries(REPORT_STATUS_LABELS).map(([v, l]) => (
            <option key={v} value={v}>
              {l}
            </option>
          ))}
        </Select>
      </Field>
      <Field id={`notes-${reportId}`} label="Internal moderation notes">
        <Textarea id={`notes-${reportId}`} name="admin_notes" rows={1} maxLength={4000} defaultValue={notes ?? ""} className="min-h-11" />
      </Field>
      <Button type="submit" variant="secondary" pending={pending}>
        Save
      </Button>
    </form>
  );
}

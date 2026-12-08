"use client";

import Link from "next/link";
import { useRef, useState, useTransition } from "react";
import { Bookmark, BookmarkCheck, Flag } from "lucide-react";
import { toast } from "sonner";
import { Button, buttonClasses } from "@/components/ui/button";
import { Field, Select, Textarea } from "@/components/ui/field";
import { submitReport, toggleSavedProject } from "@/app/actions/operator";
import { useFormAction } from "@/hooks/use-form-action";
import { REPORT_REASON_LABELS } from "@/lib/labels";

export function SaveButton({
  projectId,
  initialSaved,
  signedIn,
  nextPath,
  className,
}: {
  projectId: string;
  initialSaved: boolean;
  signedIn: boolean;
  nextPath: string;
  className?: string;
}) {
  const [saved, setSaved] = useState(initialSaved);
  const [pending, startTransition] = useTransition();

  if (!signedIn) {
    return (
      <Link
        href={`/auth/sign-in?next=${encodeURIComponent(nextPath)}`}
        className={buttonClasses("secondary", "md", className)}
      >
        <Bookmark /> Save
      </Link>
    );
  }

  return (
    <Button
      variant="secondary"
      className={className}
      pending={pending}
      icon={saved ? <BookmarkCheck className="text-amalfi" /> : <Bookmark />}
      aria-pressed={saved}
      onClick={() => {
        const previous = saved;
        setSaved(!previous); // optimistic
        startTransition(async () => {
          try {
            const result = await toggleSavedProject(projectId);
            if (result?.ok && result.data) {
              setSaved(result.data.saved);
              toast.success(result.message);
            } else {
              setSaved(previous);
              toast.error(result?.message ?? "Could not update saved projects.");
            }
          } catch {
            setSaved(previous);
            toast.error("We could not reach the server. Please try again.");
          }
        });
      }}
    >
      {saved ? "Saved" : "Save"}
    </Button>
  );
}

export function ReportListing({ projectId, signedIn, nextPath }: { projectId: string; signedIn: boolean; nextPath: string }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const { pending, onSubmit, fieldError } = useFormAction(submitReport.bind(null, projectId), {
    onSuccess: () => dialogRef.current?.close(),
    resetOnSuccess: true,
  });

  if (!signedIn) {
    return (
      <Link
        href={`/auth/sign-in?next=${encodeURIComponent(nextPath)}`}
        className="inline-flex items-center gap-1.5 text-[13px] text-muted hover:text-ink"
      >
        <Flag className="size-3.5" /> Report this listing
      </Link>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={() => dialogRef.current?.showModal()}
        className="inline-flex items-center gap-1.5 text-[13px] text-muted hover:text-ink"
      >
        <Flag className="size-3.5" /> Report this listing
      </button>
      <dialog
        ref={dialogRef}
        aria-labelledby="report-title"
        className="m-auto w-[min(92vw,480px)] rounded-[16px] border border-line bg-surface p-0 text-ink shadow-[var(--shadow-raised)]"
      >
        <form onSubmit={onSubmit} className="space-y-4 p-6" noValidate>
          <div>
            <h2 id="report-title" className="text-lg font-semibold">
              Report this listing
            </h2>
            <p className="mt-1 text-sm text-muted">
              Reports go to the moderation team only. The creator is not told who reported the listing.
            </p>
          </div>
          <Field id="report-reason" label="Reason" error={fieldError("reason")}>
            <Select id="report-reason" name="reason" required defaultValue="" error={fieldError("reason")}>
              <option value="" disabled>
                Choose a reason
              </option>
              {Object.entries(REPORT_REASON_LABELS).map(([v, l]) => (
                <option key={v} value={v}>
                  {l}
                </option>
              ))}
            </Select>
          </Field>
          <Field id="report-details" label="What did you notice?" error={fieldError("details")}>
            <Textarea
              id="report-details"
              name="details"
              rows={4}
              required
              minLength={10}
              maxLength={3000}
              error={fieldError("details")}
              placeholder="Be as specific as you can."
            />
          </Field>
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button variant="ghost" onClick={() => dialogRef.current?.close()} disabled={pending}>
              Cancel
            </Button>
            <Button type="submit" variant="brand" pending={pending}>
              Send report
            </Button>
          </div>
        </form>
      </dialog>
    </>
  );
}

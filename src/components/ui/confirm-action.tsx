"use client";

import { useId, useRef, useState, useTransition, type ReactNode } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/field";
import type { ActionState } from "@/lib/actions";
import { UpgradeDialog } from "@/components/plans/upgrade-dialog";
import type { PaidPlan } from "@/lib/plans";

type Variant = "primary" | "brand" | "secondary" | "ghost" | "danger" | "subtle";

interface ConfirmActionProps {
  /** Server action (usually bound to an id). Receives the optional note. */
  action: (note: string) => Promise<ActionState<unknown>>;
  label: ReactNode;
  title?: string;
  description?: ReactNode;
  confirmLabel?: string;
  variant?: Variant;
  confirmVariant?: Variant;
  size?: "sm" | "md" | "lg";
  icon?: ReactNode;
  /** Ask for a note; if minLength is set the note is required. */
  note?: { label: string; placeholder?: string; minLength?: number };
  successMessage?: string;
  /** Skip the dialog for low-risk actions. */
  skipConfirm?: boolean;
  className?: string;
  disabled?: boolean;
}

/** A button that confirms an important action in an accessible modal dialog. */
export function ConfirmAction({
  action,
  label,
  title,
  description,
  confirmLabel = "Confirm",
  variant = "secondary",
  confirmVariant,
  size = "sm",
  icon,
  note,
  successMessage,
  skipConfirm,
  className,
  disabled,
}: ConfirmActionProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [pending, startTransition] = useTransition();
  const [value, setValue] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [upgrade, setUpgrade] = useState<PaidPlan | null>(null);
  const id = useId();

  const run = () => {
    if (note?.minLength && value.trim().length < note.minLength) {
      setError(`Please write at least ${note.minLength} characters.`);
      return;
    }
    startTransition(async () => {
      try {
        const result = await action(value.trim());
        if (!result) return;
        if (result.ok) {
          toast.success(successMessage ?? result.message ?? "Done");
          dialogRef.current?.close();
          setValue("");
          setError(null);
        } else if (result.upgrade) {
          dialogRef.current?.close();
          setUpgrade(result.upgrade);
        } else {
          setError(result.message ?? "That did not work.");
          toast.error(result.message ?? "That did not work.");
        }
      } catch (e) {
        const digest = (e as { digest?: string })?.digest;
        if (typeof digest === "string" && digest.startsWith("NEXT_")) throw e;
        toast.error("We could not reach the server. Please try again.");
      }
    });
  };

  return (
    <>
      {upgrade ? <UpgradeDialog open onClose={() => setUpgrade(null)} plan={upgrade} /> : null}
      <Button
        variant={variant}
        size={size}
        icon={icon}
        className={className}
        disabled={disabled}
        pending={skipConfirm ? pending : false}
        onClick={() => (skipConfirm ? run() : dialogRef.current?.showModal())}
      >
        {label}
      </Button>
      {skipConfirm ? null : (
        <dialog
          ref={dialogRef}
          aria-labelledby={`${id}-title`}
          className="m-auto w-[min(92vw,460px)] rounded-[16px] border border-line bg-surface p-0 text-ink shadow-[var(--shadow-raised)] open:animate-fade-up"
          onClose={() => setError(null)}
        >
          <form
            method="dialog"
            className="space-y-4 p-6"
            onSubmit={(e) => {
              e.preventDefault();
              run();
            }}
          >
            <div className="space-y-1.5">
              <h2 id={`${id}-title`} className="text-lg font-semibold">
                {title}
              </h2>
              {description ? <div className="text-sm leading-relaxed text-muted">{description}</div> : null}
            </div>
            {note ? (
              <div className="space-y-1.5">
                <label htmlFor={`${id}-note`} className="text-sm font-medium">
                  {note.label}
                  {note.minLength ? null : <span className="ml-2 text-xs font-normal text-muted">Optional</span>}
                </label>
                <Textarea
                  id={`${id}-note`}
                  rows={3}
                  value={value}
                  onChange={(e) => setValue(e.target.value)}
                  placeholder={note.placeholder}
                  maxLength={2000}
                  error={error ?? undefined}
                />
              </div>
            ) : null}
            {error ? (
              <p className="text-[13px] text-danger" role="alert">
                {error}
              </p>
            ) : null}
            <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:justify-end">
              <Button variant="ghost" onClick={() => dialogRef.current?.close()} disabled={pending}>
                Cancel
              </Button>
              <Button type="submit" variant={confirmVariant ?? (variant === "danger" ? "danger" : "brand")} pending={pending}>
                {confirmLabel}
              </Button>
            </div>
          </form>
        </dialog>
      )}
    </>
  );
}

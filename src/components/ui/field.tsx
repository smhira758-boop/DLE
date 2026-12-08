import type { ComponentProps, ReactNode } from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

export const inputClasses =
  "block w-full rounded-[10px] border border-line-strong bg-surface px-3.5 py-2.5 text-[15px] text-ink placeholder:text-muted/80 transition-colors hover:border-ink/30 focus:border-amalfi focus:outline-none focus:ring-3 focus:ring-amalfi/15 disabled:bg-mist disabled:text-muted aria-[invalid=true]:border-danger aria-[invalid=true]:ring-danger/10";

interface FieldProps {
  id: string;
  label: string;
  hint?: ReactNode;
  error?: string;
  optional?: boolean;
  children: ReactNode;
  className?: string;
}

export function Field({ id, label, hint, error, optional, children, className }: FieldProps) {
  return (
    <div className={cn("space-y-1.5", className)}>
      <label htmlFor={id} className="flex items-baseline justify-between gap-3 text-sm font-medium text-ink">
        <span>{label}</span>
        {optional ? <span className="text-xs font-normal text-muted">Optional</span> : null}
      </label>
      {children}
      {error ? (
        <p id={`${id}-error`} className="text-[13px] text-danger" role="alert">
          {error}
        </p>
      ) : hint ? (
        <p id={`${id}-hint`} className="text-[13px] leading-relaxed text-muted">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

function describedBy(id: string | undefined, error?: string, hint?: boolean) {
  if (!id) return undefined;
  if (error) return `${id}-error`;
  return hint ? `${id}-hint` : undefined;
}

interface InputProps extends ComponentProps<"input"> {
  error?: string;
  hasHint?: boolean;
}

export function Input({ className, error, hasHint, id, ...props }: InputProps) {
  return (
    <input
      id={id}
      aria-invalid={error ? true : undefined}
      aria-describedby={describedBy(id, error, hasHint)}
      className={cn(inputClasses, className)}
      {...props}
    />
  );
}

interface TextareaProps extends ComponentProps<"textarea"> {
  error?: string;
  hasHint?: boolean;
}

export function Textarea({ className, error, hasHint, id, rows = 4, ...props }: TextareaProps) {
  return (
    <textarea
      id={id}
      rows={rows}
      aria-invalid={error ? true : undefined}
      aria-describedby={describedBy(id, error, hasHint)}
      className={cn(inputClasses, "min-h-24 resize-y leading-relaxed", className)}
      {...props}
    />
  );
}

interface SelectProps extends ComponentProps<"select"> {
  error?: string;
  hasHint?: boolean;
}

export function Select({ className, error, hasHint, id, children, ...props }: SelectProps) {
  return (
    <div className="relative">
      <select
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(id, error, hasHint)}
        className={cn(inputClasses, "appearance-none pr-10", className)}
        {...props}
      >
        {children}
      </select>
      <ChevronDown className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-muted" aria-hidden />
    </div>
  );
}

interface ChoiceProps extends Omit<ComponentProps<"input">, "type"> {
  type?: "checkbox" | "radio";
  label: ReactNode;
  description?: ReactNode;
}

/** A bordered, full-width checkbox or radio option. */
export function Choice({ type = "checkbox", label, description, className, id, ...props }: ChoiceProps) {
  return (
    <label
      htmlFor={id}
      className={cn(
        "flex cursor-pointer items-start gap-3 rounded-[12px] border border-line bg-surface p-3.5 transition-colors hover:border-ink/30 has-[:checked]:border-amalfi has-[:checked]:bg-amalfi-soft/60 has-[:focus-visible]:ring-3 has-[:focus-visible]:ring-amalfi/20",
        className,
      )}
    >
      <input id={id} type={type} className="mt-0.5 size-4 shrink-0 accent-[var(--amalfi)]" {...props} />
      <span className="space-y-0.5">
        <span className="block text-sm font-medium text-ink">{label}</span>
        {description ? <span className="block text-[13px] leading-relaxed text-muted">{description}</span> : null}
      </span>
    </label>
  );
}

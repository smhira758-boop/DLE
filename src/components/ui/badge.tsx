import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export type Tone = "neutral" | "brand" | "sea" | "cream" | "citrus" | "success" | "danger" | "outline";

const tones: Record<Tone, string> = {
  neutral: "bg-mist text-ink-soft",
  brand: "bg-amalfi-soft text-amalfi-strong",
  sea: "bg-sea-soft text-amalfi-strong",
  cream: "bg-cream-soft text-[#5c470c]",
  citrus: "bg-citrus-soft text-[#7a4200]",
  success: "bg-success-soft text-success",
  danger: "bg-danger-soft text-danger",
  outline: "border border-line-strong bg-surface text-ink-soft",
};

export function Badge({
  tone = "neutral",
  icon,
  children,
  className,
  title,
}: {
  tone?: Tone;
  icon?: ReactNode;
  children: ReactNode;
  className?: string;
  title?: string;
}) {
  return (
    <span
      title={title}
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium whitespace-nowrap [&_svg]:size-3.5 [&_svg]:shrink-0",
        tones[tone],
        className,
      )}
    >
      {icon}
      {children}
    </span>
  );
}

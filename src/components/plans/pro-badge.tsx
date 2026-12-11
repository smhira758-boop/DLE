import { Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";

/** Shown next to members who currently hold the Pro plan. */
export function ProBadge({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full bg-navy px-2 py-0.5 text-[13px] leading-5 font-semibold text-cream",
        className,
      )}
      title="Pro member"
    >
      <Sparkles className="size-3" aria-hidden /> Pro
    </span>
  );
}

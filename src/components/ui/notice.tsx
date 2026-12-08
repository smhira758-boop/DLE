import type { ReactNode } from "react";
import { CircleAlert, Info, ShieldCheck } from "lucide-react";
import { cn } from "@/lib/utils";

const styles = {
  info: { box: "border-amalfi/15 bg-amalfi-soft/70", icon: <Info className="text-amalfi" /> },
  warm: { box: "border-[#eadb9c] bg-cream-soft", icon: <Info className="text-[#7a5c00]" /> },
  warning: { box: "border-citrus/40 bg-citrus-soft", icon: <CircleAlert className="text-[#9a5300]" /> },
  danger: { box: "border-danger/20 bg-danger-soft", icon: <CircleAlert className="text-danger" /> },
  trust: { box: "border-line bg-surface", icon: <ShieldCheck className="text-amalfi" /> },
} as const;

export function Notice({
  tone = "info",
  title,
  children,
  className,
  action,
}: {
  tone?: keyof typeof styles;
  title?: ReactNode;
  children?: ReactNode;
  className?: string;
  action?: ReactNode;
}) {
  const s = styles[tone];
  return (
    <div className={cn("flex flex-wrap gap-3 rounded-[12px] border px-4 py-3.5 text-sm text-ink sm:flex-nowrap", s.box, className)}>
      <span className="mt-0.5 shrink-0 [&_svg]:size-4">{s.icon}</span>
      <div className="min-w-0 flex-1 space-y-1">
        {title ? <p className="font-medium">{title}</p> : null}
        {children ? <div className="leading-relaxed text-ink-soft">{children}</div> : null}
      </div>
      {action ? <div className="shrink-0 self-center">{action}</div> : null}
    </div>
  );
}

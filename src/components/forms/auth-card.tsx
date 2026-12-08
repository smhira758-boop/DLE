import type { ReactNode } from "react";
import { LogoTile } from "@/components/layout/logo";

export function AuthCard({ title, description, children, footer }: { title: string; description?: ReactNode; children: ReactNode; footer?: ReactNode }) {
  return (
    <div className="animate-fade-up">
      <div className="rounded-[20px] border border-line bg-surface p-7 shadow-[var(--shadow-raised)] sm:p-9">
        <LogoTile />
        <h1 className="mt-6 text-2xl font-semibold tracking-tight text-ink">{title}</h1>
        {description ? <p className="mt-2 text-sm leading-relaxed text-muted">{description}</p> : null}
        <div className="mt-7">{children}</div>
      </div>
      {footer ? <div className="mt-6 text-center text-sm text-muted">{footer}</div> : null}
    </div>
  );
}

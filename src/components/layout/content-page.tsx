import type { ReactNode } from "react";
import { ArrowRight } from "lucide-react";
import { LinkButton } from "@/components/ui/button";

export function ContentHero({ eyebrow, title, description, children }: { eyebrow: string; title: string; description: string; children?: ReactNode }) {
  return (
    <section className="relative overflow-hidden border-b border-line">
      <div className="container-page relative py-16 sm:py-24">
        <div className="max-w-3xl animate-fade-up">
          <p className="eyebrow">{eyebrow}</p>
          <h1 className="mt-4 text-[38px] leading-[1.08] font-semibold tracking-tight text-ink sm:text-[52px]">{title}</h1>
          <p className="mt-6 max-w-2xl text-[17px] leading-relaxed text-ink-soft sm:text-lg">{description}</p>
          {children ? <div className="mt-9 flex flex-col gap-3 sm:flex-row">{children}</div> : null}
        </div>
      </div>
    </section>
  );
}

export function NumberedSteps({ steps }: { steps: Array<{ title: string; body: string }> }) {
  return (
    <ol className="divide-y divide-line border-y border-line">
      {steps.map((s, i) => (
        <li key={s.title} className="grid gap-3 py-8 sm:grid-cols-[80px_minmax(0,280px)_1fr] sm:gap-8">
          <span className="font-mono text-sm text-muted">{String(i + 1).padStart(2, "0")}</span>
          <h3 className="text-lg font-semibold tracking-tight text-ink">{s.title}</h3>
          <p className="text-[15px] leading-relaxed text-ink-soft">{s.body}</p>
        </li>
      ))}
    </ol>
  );
}

export function ContentSection({ eyebrow, title, children, muted }: { eyebrow?: string; title: string; children: ReactNode; muted?: boolean }) {
  return (
    <section className={muted ? "border-b border-line bg-surface py-16 sm:py-24" : "border-b border-line py-16 sm:py-24"}>
      <div className="container-page">
        {eyebrow ? <p className="eyebrow">{eyebrow}</p> : null}
        <h2 className="mt-3 max-w-2xl text-[30px] leading-[1.1] font-semibold tracking-tight text-ink sm:text-[38px]">{title}</h2>
        <div className="mt-10">{children}</div>
      </div>
    </section>
  );
}

export function CtaBand({ title, primary, secondary }: { title: string; primary: { href: string; label: string }; secondary?: { href: string; label: string } }) {
  return (
    <section className="py-16 sm:py-20">
      <div className="container-page flex flex-col items-start justify-between gap-6 rounded-[16px] bg-ink px-7 py-12 text-white sm:flex-row sm:items-center sm:px-12">
        <h2 className="max-w-xl text-[28px] leading-tight font-semibold tracking-tight">{title}</h2>
        <div className="flex flex-wrap gap-3">
          <LinkButton href={primary.href} size="lg" variant="light" iconRight={<ArrowRight />}>
            {primary.label}
          </LinkButton>
          {secondary ? (
            <LinkButton href={secondary.href} size="lg" variant="outlineLight">
              {secondary.label}
            </LinkButton>
          ) : null}
        </div>
      </div>
    </section>
  );
}

export function Prose({ children }: { children: ReactNode }) {
  return (
    <div className="max-w-[720px] space-y-5 text-[15px] leading-relaxed text-ink-soft [&_h2]:pt-6 [&_h2]:text-xl [&_h2]:font-semibold [&_h2]:text-ink [&_li]:ml-5 [&_li]:list-disc [&_ul]:space-y-2">
      {children}
    </div>
  );
}

import { ArrowRight, Check, KeyRound, ShieldCheck } from "lucide-react";
import { LinkButton } from "@/components/ui/button";
import { brandCopy, siteConfig } from "@/config/site";

export function Hero() {
  const [first, second] = brandCopy.headline;
  return (
    <section className="hero-backdrop relative overflow-hidden border-b border-line">
      <div className="container-page grid items-center gap-14 pt-16 pb-20 sm:pt-20 lg:grid-cols-[1.15fr_0.85fr] lg:gap-14 lg:pt-28 lg:pb-28">
        <div className="max-w-[660px] animate-fade-up">
          <p className="text-[14px] font-medium text-amalfi">{siteConfig.tagline}</p>

          <h1 className="mt-5 text-[42px] leading-[1.04] font-semibold tracking-[-0.04em] text-ink sm:text-[58px] lg:text-[64px]">
            {first} <span className="mark-highlight text-navy">{second}</span>
          </h1>

          <p className="mt-6 max-w-[560px] text-[18px] leading-relaxed text-ink-soft">
            Creators list SaaS products and web apps they own. Operators lease them, run them and grow them. Ownership
            never changes hands.
          </p>

          <div className="mt-9 flex flex-col gap-3 sm:flex-row">
            <LinkButton href="/marketplace" size="lg" iconRight={<ArrowRight />} className="h-12 px-6 text-[15px]">
              Explore projects
            </LinkButton>
            <LinkButton href="/creator/projects/new" size="lg" variant="secondary" className="h-12 px-6 text-[15px]">
              List your project
            </LinkButton>
          </div>

          <ul className="mt-10 grid gap-3 border-t border-line pt-7 text-[14px] text-ink-soft sm:grid-cols-3">
            {["Every listing reviewed by a person", "Ownership stays with the creator", "Free to list and apply"].map((c) => (
              <li key={c} className="flex items-start gap-2">
                <Check className="mt-0.5 size-4 shrink-0 text-amalfi" strokeWidth={2.5} aria-hidden /> {c}
              </li>
            ))}
          </ul>
        </div>

        <ProductCard />
      </div>
    </section>
  );
}

/** The product's lease workspace, filled with a clearly labelled sample lease. */
function ProductCard() {
  const terms = [
    ["Rent", "$100 per month"],
    ["Term", "6 months"],
    ["Hosting costs", "Paid by the operator"],
    ["Notice to end", "30 days, either party"],
  ];
  const handover = [
    { label: "Repository access granted", done: true },
    { label: "Domain and DNS shared", done: true },
    { label: "Hosting account transferred", done: true },
    { label: "Analytics access", done: false },
  ];
  return (
    <figure
      className="relative mx-auto w-full max-w-[560px] animate-fade-up lg:mr-0"
      aria-label="Preview of the lease workspace with a sample lease"
    >
      <div className="overflow-hidden rounded-[16px] border border-line bg-surface shadow-[var(--shadow-raised)]">
        <div className="flex items-center justify-between border-b border-line px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <span className="flex size-7 items-center justify-center rounded-md bg-navy text-[11px] font-semibold text-cream">SA</span>
            <div>
              <p className="text-[13px] leading-tight font-semibold text-ink">Scheduling app for tutors</p>
              <p className="text-[11px] text-muted">Lease workspace</p>
            </div>
          </div>
          <span className="rounded-full bg-mist px-2.5 py-1 text-[10px] font-semibold tracking-wide text-muted uppercase">
            Sample
          </span>
        </div>

        <div className="space-y-4 p-5">
          <div className="flex flex-wrap gap-2">
            <span className="inline-flex items-center gap-1 rounded-full bg-amalfi-soft px-2.5 py-1 text-[11px] font-medium text-amalfi-strong">
              <ShieldCheck className="size-3" /> Ownership evidence reviewed
            </span>
            <span className="inline-flex items-center gap-1 rounded-full bg-success-soft px-2.5 py-1 text-[11px] font-medium text-success">
              <Check className="size-3" strokeWidth={3} /> Terms acknowledged by both
            </span>
          </div>

          <dl className="divide-y divide-line rounded-xl border border-line">
            {terms.map(([k, v]) => (
              <div key={k} className="flex justify-between gap-4 px-4 py-2.5 text-[13px]">
                <dt className="text-muted">{k}</dt>
                <dd className="font-medium text-ink tabular-nums">{v}</dd>
              </div>
            ))}
          </dl>

          <div className="rounded-xl border border-line p-4">
            <div className="flex items-center justify-between text-[13px]">
              <span className="font-semibold text-ink">Handover</span>
              <span className="text-muted tabular-nums">3 of 4</span>
            </div>
            <div className="mt-2.5 h-1 overflow-hidden rounded-full bg-mist">
              <div className="h-full w-3/4 rounded-full bg-amalfi" />
            </div>
            <ul className="mt-3.5 grid gap-2 sm:grid-cols-2">
              {handover.map((h) => (
                <li key={h.label} className="flex items-center gap-2 text-[12px]">
                  <span
                    className={`flex size-4 shrink-0 items-center justify-center rounded-[5px] ${h.done ? "bg-amalfi text-white" : "border border-line-strong"}`}
                  >
                    {h.done ? <Check className="size-3" strokeWidth={3} /> : null}
                  </span>
                  <span className={h.done ? "text-ink-soft" : "text-muted"}>{h.label}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="flex items-center gap-2.5 border-t border-line bg-mist px-5 py-3 text-[12px] text-ink-soft">
          <KeyRound className="size-3.5 shrink-0 text-muted" />
          Permission to operate for 6 months. Ownership stays with the creator.
        </div>
      </div>
    </figure>
  );
}

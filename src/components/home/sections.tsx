import { ArrowRight, Check, FileCheck2, Lock, ShieldCheck, UserRound } from "lucide-react";
import { LinkButton } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { ProjectCard } from "@/components/marketplace/project-card";
import { PRICING_MODEL_DESCRIPTIONS, PRICING_MODEL_LABELS } from "@/lib/labels";
import type { ListingWithCreator } from "@/lib/queries/marketplace";
import { LogoMark } from "@/components/layout/logo";
import { brandCopy, siteConfig } from "@/config/site";

function SectionIntro({
  id,
  eyebrow,
  title,
  description,
  action,
  center,
}: {
  id?: string;
  eyebrow: string;
  title: string;
  description?: string;
  action?: React.ReactNode;
  center?: boolean;
}) {
  return (
    <div className={center ? "mx-auto max-w-3xl text-center" : "flex flex-wrap items-end justify-between gap-6"}>
      <div className={center ? undefined : "max-w-2xl"}>
        <p className="text-[13px] font-medium text-amalfi">{eyebrow}</p>
        <h2
          id={id}
          className="mt-3 text-[32px] leading-[1.08] font-semibold tracking-[-0.035em] text-ink sm:text-[44px]"
        >
          {title}
        </h2>
        {description ? <p className="mt-5 text-[17px] leading-relaxed text-muted">{description}</p> : null}
      </div>
      {action}
    </div>
  );
}

// ---------------------------------------------------------------------------
/** The offer as a spec sheet. These describe how the platform works, not sample data. */
export function OfferBand() {
  const terms = [
    ["What is leased", "A working SaaS, web app or tool"],
    ["Operator gets", "The right to run it, with a guided handover"],
    ["Creator gets", "Monthly rent, a revenue share, or both"],
    ["Lease length", "1 to 12 months, or a custom term"],
    ["Ownership", "Always stays with the creator"],
    ["Platform fee", "None during launch"],
  ];
  return (
    <section className="border-y border-line bg-surface" aria-label="The offer in plain terms">
      <dl className="container-page grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6">
        {terms.map(([k, v], i) => (
          <div
            key={k}
            className={`border-line py-7 pr-5 ${i % 2 ? "pl-5" : ""} border-b md:border-b-0 md:pl-5 md:first:pl-0 lg:border-l lg:first:border-l-0 ${i >= 4 ? "border-b-0" : ""}`}
          >
            <dt className="text-xs text-muted">{k}</dt>
            <dd className="mt-1.5 text-[15px] leading-snug font-medium text-ink">{v}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

// ---------------------------------------------------------------------------
export function HowItWorks() {
  const steps = [
    { title: "Discover", body: "Browse reviewed products with their features, running costs, lease terms and evidence status." },
    { title: "Lease", body: "Apply with your experience and plan. The creator chooses the operator they trust, and both sides agree written terms." },
    { title: "Operate", body: "Work through a structured handover, then run the product within the agreed scope." },
    { title: "Grow", body: "Improve the product, then renew, end the lease, or negotiate a sale separately." },
  ];
  return (
    <section className="py-24 sm:py-32" aria-labelledby="how-heading">
      <div className="container-page">
        <SectionIntro
          id="how-heading"
          eyebrow="How it works"
          title={siteConfig.principle}
          action={
            <LinkButton href="/how-it-works" variant="ghost" iconRight={<ArrowRight />}>
              The full process
            </LinkButton>
          }
        />
        <ol className="mt-14 grid gap-px overflow-hidden rounded-[16px] border border-line bg-line sm:grid-cols-2 lg:grid-cols-4">
          {steps.map((s, i) => (
            <li key={s.title} className="bg-surface p-7">
              <span className="flex size-8 items-center justify-center rounded-full border border-line font-mono text-xs text-ink-soft">
                {i + 1}
              </span>
              <h3 className="mt-6 text-lg font-semibold tracking-tight text-ink">{s.title}</h3>
              <p className="mt-2 text-[15px] leading-relaxed text-muted">{s.body}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

// ---------------------------------------------------------------------------
function BentoCard({ className, title, body, children }: { className?: string; title: string; body: string; children: React.ReactNode }) {
  return (
    <div className={`flex flex-col overflow-hidden rounded-[18px] border border-line bg-surface ${className ?? ""}`}>
      <div className="flex-1 border-b border-line bg-mist/70 p-6 sm:p-8">{children}</div>
      <div className="p-6 sm:p-7">
        <h3 className="text-[17px] font-semibold tracking-tight text-ink">{title}</h3>
        <p className="mt-1.5 text-[15px] leading-relaxed text-muted">{body}</p>
      </div>
    </div>
  );
}

const pill = "inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-medium";

export function Features() {
  return (
    <section className="border-t border-line bg-mist py-24 sm:py-32" aria-labelledby="features-heading">
      <div className="container-page">
        <SectionIntro
          id="features-heading"
          center
          eyebrow="Built for trust"
          title="Everything a lease needs, on the record."
          description="Review, terms, handover and history live in one shared workspace, so both sides always know where they stand."
        />

        <div className="mt-14 grid gap-5 lg:grid-cols-6">
          <BentoCard
            className="lg:col-span-4"
            title="Reviewed before it is published"
            body="A person checks ownership evidence, screenshots and a working demo before any listing goes live."
          >
            <div className="mx-auto max-w-md rounded-xl border border-line bg-surface shadow-[var(--shadow-card)]">
              {[
                ["Ownership evidence", "Registrar and hosting records"],
                ["Screenshots", "6 uploaded"],
                ["Working demo", "Link opens and functions"],
              ].map(([k, v]) => (
                <div key={k} className="flex items-center gap-3 border-b border-line px-4 py-3 last:border-b-0">
                  <span className="flex size-5 items-center justify-center rounded-full bg-success-soft text-success">
                    <Check className="size-3" strokeWidth={3} />
                  </span>
                  <span className="text-[13px] font-medium text-ink">{k}</span>
                  <span className="ml-auto text-xs text-muted">{v}</span>
                </div>
              ))}
              <div className="flex justify-center border-t border-line bg-background/60 px-4 py-3">
                <span className={`${pill} bg-amalfi-soft text-amalfi-strong`}>
                  <ShieldCheck className="size-3" /> Ownership evidence reviewed
                </span>
              </div>
            </div>
          </BentoCard>

          <BentoCard
            className="lg:col-span-2"
            title="Ownership never moves"
            body="A lease grants permission to operate. It is never a sale."
          >
            <div className="flex h-full flex-col items-center justify-center gap-3">
              <div className="flex items-center gap-3">
                <Party label="Creator" sub="Owner" />
                <span className="h-px w-8 bg-line-strong" />
                <Party label="Operator" sub="Runs it" />
              </div>
              <span className={`${pill} bg-surface text-ink-soft ring-1 ring-line`}>
                <Lock className="size-3" /> Ownership stays put
              </span>
            </div>
          </BentoCard>

          <BentoCard className="lg:col-span-2" title="Written, versioned terms" body="Every change creates a new version both sides acknowledge.">
            <div className="relative mx-auto h-[120px] max-w-[240px]">
              <div className="absolute inset-x-5 top-0 h-[96px] rounded-lg border border-line bg-surface/70" />
              <div className="absolute inset-x-0 top-4 rounded-lg border border-line bg-surface p-3.5 shadow-[var(--shadow-raised)]">
                <p className="text-xs font-semibold text-ink">Terms · version 2</p>
                <p className="mt-1 text-[11px] text-muted">$100 / month · 6 months</p>
                <p className="mt-2.5 inline-flex items-center gap-1 text-[11px] font-medium text-success">
                  <Check className="size-3" strokeWidth={3} /> Acknowledged by both
                </p>
              </div>
            </div>
          </BentoCard>

          <BentoCard className="lg:col-span-2" title="Structured handover" body="Access, domains and hosting tracked item by item.">
            <div className="mx-auto max-w-[240px] space-y-2">
              {["Repository access", "Domain and DNS", "Hosting account"].map((l, i) => (
                <div key={l} className="flex items-center gap-2.5 rounded-lg border border-line bg-surface px-3 py-2 text-xs">
                  <span className={`flex size-4 items-center justify-center rounded-[5px] ${i < 2 ? "bg-amalfi text-white" : "border border-line-strong"}`}>
                    {i < 2 ? <Check className="size-3" strokeWidth={3} /> : null}
                  </span>
                  <span className={i < 2 ? "text-ink-soft" : "text-muted"}>{l}</span>
                </div>
              ))}
            </div>
          </BentoCard>

          <BentoCard className="lg:col-span-2" title="Honest numbers" body="Every figure says whether it is creator reported or evidence reviewed.">
            <div className="mx-auto max-w-[240px] divide-y divide-line rounded-lg border border-line bg-surface">
              {[
                ["Monthly revenue", "Creator reported", "bg-mist text-ink-soft"],
                ["Active users", "Evidence reviewed", "bg-success-soft text-success"],
              ].map(([k, tag, c]) => (
                <div key={k} className="flex items-center justify-between gap-2 px-3 py-2.5">
                  <span className="text-xs text-ink">{k}</span>
                  <span className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${c}`}>{tag}</span>
                </div>
              ))}
            </div>
          </BentoCard>
        </div>
      </div>
    </section>
  );
}

function Party({ label, sub }: { label: string; sub: string }) {
  return (
    <div className="flex flex-col items-center gap-1.5">
      <span className="flex size-11 items-center justify-center rounded-full border border-line bg-surface shadow-[var(--shadow-card)]">
        <UserRound className="size-5 text-ink-soft" />
      </span>
      <span className="text-xs font-medium text-ink">{label}</span>
      <span className="-mt-1 text-[11px] text-muted">{sub}</span>
    </div>
  );
}

// ---------------------------------------------------------------------------
export function FeaturedProjects({ listings }: { listings: ListingWithCreator[] }) {
  return (
    <section className="border-t border-line py-24 sm:py-32" aria-labelledby="featured-heading">
      <div className="container-page">
        <SectionIntro
          id="featured-heading"
          eyebrow="Marketplace"
          title="Products available to lease"
          action={
            listings.length ? (
              <LinkButton href="/marketplace" variant="secondary" iconRight={<ArrowRight />}>
                View all products
              </LinkButton>
            ) : undefined
          }
        />
        {listings.length ? (
          <div className="mt-14 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {listings.map((l, i) => (
              <ProjectCard key={l.id} listing={l} priority={i === 0} />
            ))}
          </div>
        ) : (
          <EmptyState
            className="mt-14 py-16"
            icon={<FileCheck2 />}
            title="The first listings are in review"
            description="Every product is checked before it is published, so the marketplace starts small and grows carefully. Own a working product? It could be one of the first."
            action={
              <>
                <LinkButton href="/creator/projects/new">List your project</LinkButton>
                <LinkButton href="/for-operators" variant="secondary">
                  What operators can expect
                </LinkButton>
              </>
            }
          />
        )}
      </div>
    </section>
  );
}

// ---------------------------------------------------------------------------
export function TwoSides() {
  const sides = [
    {
      eyebrow: "For creators",
      title: brandCopy.creator,
      points: [
        "Set the rent, the term and what the operator may change.",
        "Choose who operates it from real applications.",
        "Keep ownership. A lease is never a sale.",
      ],
      cta: { href: "/creator/projects/new", label: "List your project" },
      more: "/for-creators",
    },
    {
      eyebrow: "For operators",
      title: brandCopy.operator,
      points: [
        "See running costs and responsibilities before you apply.",
        "Know exactly which figures are creator reported.",
        "Agree terms and handover on a shared record.",
      ],
      cta: { href: "/marketplace", label: "Explore projects" },
      more: "/for-operators",
    },
  ];
  return (
    <section className="border-t border-line py-24 sm:py-32" aria-labelledby="sides-heading">
      <div className="container-page">
        <SectionIntro id="sides-heading" center eyebrow="Two sides, one arrangement" title="Built for the people who make products and the people who run them." />
        <div className="mt-14 grid gap-5 lg:grid-cols-2">
          {sides.map((s, i) => (
            <div key={s.eyebrow} className="flex flex-col rounded-[18px] border border-line bg-surface p-8 sm:p-10">
              <p className="text-[13px] font-medium text-amalfi">{s.eyebrow}</p>
              <h3 className="mt-3 text-[24px] leading-snug font-semibold tracking-tight text-ink">{s.title}</h3>
              <ul className="mt-7 space-y-3.5">
                {s.points.map((c) => (
                  <li key={c} className="flex gap-3 text-[15px] leading-relaxed text-ink-soft">
                    <Check className="mt-1 size-4 shrink-0 text-amalfi" aria-hidden /> {c}
                  </li>
                ))}
              </ul>
              <div className="mt-auto flex flex-wrap gap-3 pt-9">
                <LinkButton href={s.cta.href} variant={i === 0 ? "brand" : "primary"}>
                  {s.cta.label}
                </LinkButton>
                <LinkButton href={s.more} variant="ghost" iconRight={<ArrowRight />}>
                  Learn more
                </LinkButton>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

// ---------------------------------------------------------------------------
export function LeasingModels() {
  const models = ["fixed", "revenue_share", "hybrid"] as const;
  const examples = { fixed: "$100 per month", revenue_share: "20% of revenue", hybrid: "$40 per month + 10%" };
  return (
    <section className="border-t border-line bg-surface py-24 sm:py-32" aria-labelledby="leasing-heading">
      <div className="container-page">
        <SectionIntro
          id="leasing-heading"
          eyebrow="Lease models"
          title="Three ways to set the rent."
          description="The creator proposes the model. Both parties acknowledge the final terms before anyone touches the product."
        />
        <div className="mt-14 grid gap-5 md:grid-cols-3">
          {models.map((m) => (
            <div key={m} className="rounded-[18px] border border-line bg-mist/60 p-7">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-[17px] font-semibold text-ink">{PRICING_MODEL_LABELS[m]}</h3>
                {m === "fixed" ? <span className="rounded-full bg-surface px-2 py-0.5 text-[11px] font-medium text-ink-soft ring-1 ring-line">Most common</span> : null}
              </div>
              <p className="mt-6 text-[28px] font-semibold tracking-tight text-ink tabular-nums">{examples[m]}</p>
              <p className="text-xs text-muted">Example</p>
              <p className="mt-5 border-t border-line pt-5 text-[15px] leading-relaxed text-muted">{PRICING_MODEL_DESCRIPTIONS[m]}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

// ---------------------------------------------------------------------------
export function TrustSection() {
  const reviewed = [
    "Ownership evidence, such as registrar, hosting or repository records, is checked by a person.",
    "Listings must include screenshots and a working demo.",
    "Listings can be reported, and moderators can pause or remove them.",
  ];
  const notClaimed = [
    "We do not guarantee income, returns or the success of any product.",
    "Revenue, traffic and user figures are creator reported unless marked reviewed.",
    "We do not hold funds, run escrow or execute contracts.",
  ];
  return (
    <section className="border-t border-line py-24 sm:py-32" aria-labelledby="trust-heading">
      <div className="container-page">
        <SectionIntro
          id="trust-heading"
          eyebrow="Trust and review"
          title="Honest about what we check, and what we do not."
          action={
            <LinkButton href="/trust" variant="ghost" iconRight={<ArrowRight />}>
              Read the review process
            </LinkButton>
          }
        />
        <div className="mt-14 grid gap-5 lg:grid-cols-2">
          {[
            { title: "What we review", items: reviewed, check: true },
            { title: "What we do not claim", items: notClaimed, check: false },
          ].map((col) => (
            <div key={col.title} className="rounded-[18px] border border-line bg-surface p-8">
              <h3 className="text-[17px] font-semibold text-ink">{col.title}</h3>
              <ul className="mt-6 space-y-4">
                {col.items.map((r) => (
                  <li key={r} className="flex gap-3 text-[15px] leading-relaxed text-ink-soft">
                    {col.check ? (
                      <Check className="mt-1 size-4 shrink-0 text-success" strokeWidth={2.5} aria-hidden />
                    ) : (
                      <span className="mt-2.5 size-1.5 shrink-0 rounded-full bg-muted" aria-hidden />
                    )}
                    {r}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

// ---------------------------------------------------------------------------
export function FinalCta() {
  return (
    <section className="pb-24 sm:pb-32">
      <div className="container-page">
        <div className="relative overflow-hidden rounded-[24px] bg-navy px-7 py-20 text-center text-white sm:px-14 sm:py-24">
          <div
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                "radial-gradient(50% 70% at 50% 0%, rgb(46 90 167 / 0.6) 0%, transparent 70%), radial-gradient(30% 40% at 85% 100%, rgb(134 197 255 / 0.16) 0%, transparent 70%)",
            }}
            aria-hidden
          />
          <div className="relative mx-auto max-w-2xl">
            <LogoMark tone="cream" className="mx-auto mb-8 block h-14" />
            <h2 className="text-[34px] leading-[1.05] font-semibold tracking-[-0.035em] sm:text-[52px]">
              {siteConfig.tagline}
            </h2>
            <p className="mt-5 text-[17px] leading-relaxed text-white/70">
              Creating an account, listing a product and applying for a lease are all free during launch.
            </p>
            <div className="mt-9 flex flex-col justify-center gap-3 sm:flex-row">
              <LinkButton href="/marketplace" size="lg" variant="cream" iconRight={<ArrowRight />} className="h-12 px-6">
                Explore projects
              </LinkButton>
              <LinkButton href="/creator/projects/new" size="lg" variant="outlineLight" className="h-12 px-6">
                List your project
              </LinkButton>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

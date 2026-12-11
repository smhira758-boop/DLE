import { ArrowRight, Check, Clock } from "lucide-react";
import { LinkButton } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { ProjectCard } from "@/components/marketplace/project-card";
import type { ListingWithCreator } from "@/lib/queries/marketplace";
import { LogoMark } from "@/components/layout/logo";
import { PRICING_SUMMARY, brandCopy, siteConfig } from "@/config/site";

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
export function FeaturedProjects({ listings }: { listings: ListingWithCreator[] }) {
  return (
    <section className="border-t border-line py-24 sm:py-32" aria-labelledby="featured-heading">
      <div className="container-page">
        <SectionIntro
          id="featured-heading"
          eyebrow="Marketplace"
          title={listings.length ? "Products available to lease" : "The first projects are coming soon"}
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
            icon={<Clock />}
            title="Coming soon"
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
              {PRICING_SUMMARY} Lease payments go directly between creators and operators.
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

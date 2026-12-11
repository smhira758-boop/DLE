import type { Metadata } from "next";
import { Check } from "lucide-react";
import { ContentHero, ContentSection } from "@/components/layout/content-page";
import { Button, LinkButton } from "@/components/ui/button";
import { getSessionUser } from "@/lib/auth/session";
import { PRICING_SUMMARY } from "@/config/site";
import { ALWAYS_FREE, FEATURES, PLAN_META, PLANS, PRO_SEAT_LIMIT, planHighlights, type Plan } from "@/lib/plans";
import { getPlan, getProSeatsLeft } from "@/lib/queries/plan";
import { formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Pricing",
  description: PRICING_SUMMARY,
};

const FAQ = [
  {
    q: "Can I cancel?",
    a: "Yes. A plan simply runs until the end of the period you paid for and is not renewed. There is no notice period.",
  },
  {
    q: "What happens if my plan ends?",
    a: "Your published listings pause automatically and come back as soon as you renew. Leases you are already in keep working, and you can still accept or decline applications you received.",
  },
  {
    q: "Do you take a cut of my lease?",
    a: "No. DLE never handles lease payments: creators and operators pay each other directly. DLE only charges for its own plans.",
  },
];

export default async function PricingPage() {
  const [user, viewer, seatsLeft] = await Promise.all([getSessionUser(), getPlan(), getProSeatsLeft()]);
  const current: Plan | null = user ? viewer.plan : null;

  function action(plan: Plan) {
    if (current === plan) {
      return (
        <Button variant="secondary" className="w-full" disabled>
          Your plan
        </Button>
      );
    }
    if (plan === "free") {
      return user ? null : (
        <LinkButton href="/auth/sign-up" variant="secondary" className="w-full">
          Create a free account
        </LinkButton>
      );
    }
    if (plan === "pro" && seatsLeft === 0 && current !== "pro") {
      return (
        <Button variant="secondary" className="w-full" disabled>
          All seats taken
        </Button>
      );
    }
    const href = `/pricing/request?plan=${plan}`;
    return (
      <LinkButton
        href={user ? href : `/auth/sign-in?next=${encodeURIComponent(href)}`}
        variant={plan === "pro" ? "brand" : "secondary"}
        className="w-full"
      >
        Request access
      </LinkButton>
    );
  }

  return (
    <>
      <ContentHero eyebrow="Pricing" title="Free to browse. Pay when you make deals." description={PRICING_SUMMARY} />

      <ContentSection title="Plans">
        <div className="grid gap-4 md:grid-cols-3">
          {PLANS.map((plan) => {
            const meta = PLAN_META[plan];
            const { includesPrevious, features } = planHighlights(plan);
            const isPro = plan === "pro";
            return (
              <div
                key={plan}
                className={cn(
                  "relative flex flex-col rounded-[var(--radius-card)] border bg-surface p-6",
                  isPro ? "border-navy shadow-[var(--shadow-hover)] ring-1 ring-navy" : "border-line",
                )}
              >
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-lg font-semibold text-ink">{meta.name}</h3>
                  {current === plan ? (
                    <span className="rounded-full bg-success-soft px-2 py-0.5 text-[13px] font-medium text-success">Your plan</span>
                  ) : isPro ? (
                    <span className="rounded-full bg-navy px-2 py-0.5 text-[13px] font-medium text-cream">Limited</span>
                  ) : null}
                </div>
                <p className="mt-1 text-[15px] text-muted">{meta.summary}</p>
                <p className="mt-6 flex items-baseline gap-2">
                  <span className="text-[28px] font-semibold tracking-tight text-ink tabular-nums">{meta.price}</span>
                  <span className="text-[15px] text-muted">{meta.period}</span>
                </p>
                {isPro && seatsLeft !== null ? (
                  <p className="mt-2 text-[13px] font-medium text-navy">
                    {seatsLeft} of {PRO_SEAT_LIMIT} seats left
                  </p>
                ) : null}
                <ul className="mt-6 flex-1 space-y-3">
                  {includesPrevious ? (
                    <li className="flex gap-2.5 text-[15px] font-medium text-ink">
                      <Check className="mt-1 size-4 shrink-0 text-success" strokeWidth={2.5} aria-hidden />
                      Everything in {PLAN_META[includesPrevious].name}
                    </li>
                  ) : null}
                  {features.map((f) => (
                    <li key={f} className="flex gap-2.5 text-[15px] text-ink-soft">
                      <Check className="mt-1 size-4 shrink-0 text-success" strokeWidth={2.5} aria-hidden />
                      {FEATURES[f]}
                    </li>
                  ))}
                </ul>
                <div className="mt-8 min-h-10">{action(plan)}</div>
              </div>
            );
          })}
        </div>
        {user && viewer.plan !== "free" && viewer.periodEnd ? (
          <p className="mt-6 text-[15px] text-ink-soft">
            Your {PLAN_META[viewer.plan].name} plan runs until {formatDate(viewer.periodEnd)}.
          </p>
        ) : null}
        <p className="mt-8 max-w-2xl text-[15px] leading-relaxed text-muted">
          Online payment is not live yet. Request access and an administrator will switch your plan on by hand. Plans pay
          for using DLE only: lease payments go directly between creators and operators, and DLE never holds that money or
          signs contracts on anyone&apos;s behalf.
        </p>
      </ContentSection>

      <ContentSection title="Always free, whatever your plan" muted>
        <ul className="grid gap-3 md:grid-cols-3">
          {ALWAYS_FREE.map((item) => (
            <li key={item} className="flex gap-2.5 text-[15px] text-ink-soft">
              <Check className="mt-1 size-4 shrink-0 text-success" strokeWidth={2.5} aria-hidden />
              {item}
            </li>
          ))}
        </ul>
      </ContentSection>

      <ContentSection title="Questions">
        <dl className="max-w-3xl divide-y divide-line border-y border-line">
          {FAQ.map((item) => (
            <div key={item.q} className="py-6">
              <dt className="text-[17px] font-semibold text-ink">{item.q}</dt>
              <dd className="mt-2 text-[15px] leading-relaxed text-ink-soft">{item.a}</dd>
            </div>
          ))}
        </dl>
      </ContentSection>
    </>
  );
}

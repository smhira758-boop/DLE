import type { Metadata } from "next";
import { CtaBand, ContentHero, ContentSection, NumberedSteps } from "@/components/layout/content-page";
import { LinkButton } from "@/components/ui/button";
import { getSessionUser } from "@/lib/auth/session";
import { PRICING_MODEL_DESCRIPTIONS, PRICING_MODEL_LABELS } from "@/lib/labels";

export const metadata: Metadata = {
  title: "How it works",
  description: "How listing, applying, agreeing terms and handing over a digital project works on the marketplace.",
};

const lifecycle = [
  { title: "A creator submits a project", body: "Details, screenshots, a functionality demo, optional performance figures, private ownership evidence and proposed lease terms." },
  { title: "A reviewer checks the listing", body: "A person reviews the ownership evidence and the listing before it is published. The listing shows exactly what was reviewed." },
  { title: "Operators discover it", body: "Anyone can browse the marketplace. Each listing shows the operating responsibilities, lease terms and the evidence status of every figure." },
  { title: "An operator applies", body: "Signed-in operators send their experience, an operating plan, availability and intended improvements. Only the creator and moderators can read it." },
  { title: "The creator accepts", body: "Accepting an application opens a shared lease workspace with the listing's terms copied in as version one of the terms record." },
  { title: "Both parties agree the terms record", body: "Either party can propose changes. Every change creates a new version, and both parties acknowledge the version they agree with." },
  { title: "Handover", body: "A checklist covers access transfer, documentation, infrastructure, third-party services and support. Access is transferred with each provider's own tools, never by pasting passwords." },
  { title: "Operate, then renew, end or negotiate a sale", body: "The record stays active for the agreed term. At the end it can be marked complete or terminated. Any sale of the project is negotiated separately." },
];

export default async function HowItWorksPage() {
  const user = await getSessionUser();
  return (
    <>
      <ContentHero
        eyebrow="How it works"
        title="A structured path from listing to a running product."
        description="The marketplace connects creators who own digital projects with operators who want to run them, and keeps the arrangement clear at every step."
      >
        <LinkButton href="/marketplace" size="lg">
          Explore projects
        </LinkButton>
        <LinkButton href="/creator/projects/new" size="lg" variant="secondary">
          List your project
        </LinkButton>
      </ContentHero>

      <ContentSection eyebrow="The lifecycle" title="Eight steps, each one recorded.">
        <NumberedSteps steps={lifecycle} />
      </ContentSection>

      <ContentSection eyebrow="Lease structures" title="Three ways to price a lease." muted>
        <div className="grid gap-5 md:grid-cols-3">
          {(["fixed", "revenue_share", "hybrid"] as const).map((m) => (
            <div key={m} className="rounded-[18px] border border-line bg-background p-7">
              <h3 className="text-lg font-semibold text-ink">{PRICING_MODEL_LABELS[m]}</h3>
              <p className="mt-2 text-[15px] leading-relaxed text-muted">{PRICING_MODEL_DESCRIPTIONS[m]}</p>
            </div>
          ))}
        </div>
        <p className="mt-8 max-w-2xl text-[15px] leading-relaxed text-ink-soft">
          Durations of 1, 3, 6 or 12 months are standard, and creators can accept custom durations. The terms record also sets out
          who pays for hosting, advertising, maintenance, licenses and support, and how the lease can be renewed or ended.
        </p>
      </ContentSection>

      <ContentSection eyebrow="What the platform does not do" title="Clear about our role.">
        <ul className="grid max-w-4xl gap-4 text-[15px] leading-relaxed text-ink-soft md:grid-cols-2">
          <li className="rounded-[14px] border border-line bg-surface p-5">We do not collect, hold or release payments. Parties arrange payments directly between themselves.</li>
          <li className="rounded-[14px] border border-line bg-surface p-5">We do not provide escrow, and acknowledgements in the workspace are not electronic signatures.</li>
          <li className="rounded-[14px] border border-line bg-surface p-5">We do not guarantee income, returns or the performance of any project.</li>
          <li className="rounded-[14px] border border-line bg-surface p-5">A lease never transfers ownership. Creators keep their projects unless they separately agree a sale.</li>
        </ul>
      </ContentSection>

      <CtaBand title="Ready to take a look?" primary={{ href: "/marketplace", label: "Explore projects" }} secondary={user ? { href: "/dashboard", label: "Go to dashboard" } : { href: "/auth/sign-up", label: "Create an account" }} />
    </>
  );
}

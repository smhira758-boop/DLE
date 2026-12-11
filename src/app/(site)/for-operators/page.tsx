import type { Metadata } from "next";
import { Check } from "lucide-react";
import { CtaBand, ContentHero, ContentSection, NumberedSteps } from "@/components/layout/content-page";
import { LinkButton } from "@/components/ui/button";
import { getSessionUser } from "@/lib/auth/session";

export const metadata: Metadata = {
  title: "For operators",
  description: "Lease and operate an existing SaaS product, web app or tool instead of building from scratch.",
};

export default async function ForOperatorsPage() {
  const user = await getSessionUser();
  return (
    <>
      <ContentHero
        eyebrow="For operators"
        title="Build on what already exists."
        description="Skip the blank repository. Lease a working product, run it within clearly agreed terms and grow it with your own skills. Leasing gives you access to an opportunity, not a guaranteed result."
      >
        <LinkButton href="/marketplace" size="lg">
          Explore projects
        </LinkButton>
        <LinkButton href={user ? "/dashboard" : "/auth/sign-up?type=operator"} size="lg" variant="secondary">
          {user ? "Go to dashboard" : "Create an account"}
        </LinkButton>
      </ContentHero>

      <ContentSection eyebrow="Before you apply" title="Know what you are taking on.">
        <ul className="grid gap-4 md:grid-cols-2">
          {[
            "See the operating responsibilities, skills and time commitment on every listing.",
            "Every figure shows its evidence status: creator reported, evidence reviewed or not provided.",
            "Lease price, durations and expense responsibilities are visible up front.",
            "Save projects privately and compare them in your workspace.",
          ].map((t) => (
            <li key={t} className="flex gap-3 rounded-[14px] border border-line bg-surface p-5 text-[15px] leading-relaxed text-ink-soft">
              <Check className="mt-1 size-4 shrink-0 text-amalfi" /> {t}
            </li>
          ))}
        </ul>
      </ContentSection>

      <ContentSection eyebrow="From application to operating" title="What to expect." muted>
        <NumberedSteps
          steps={[
            { title: "Apply with a plan", body: "Share your experience, how you would run the product, your availability and the improvements you have in mind." },
            { title: "Hear back from the creator", body: "Your application status is always visible in your workspace, and you are notified when it changes." },
            { title: "Agree the terms record", body: "Review the terms copied from the listing, propose changes and acknowledge the version you both agree on." },
            { title: "Complete the handover", body: "Work through the checklist together. Receive access through each provider's own team features." },
            { title: "Operate within the agreed scope", body: "Keep notes on the shared timeline and renew, complete or end the lease when the term is up." },
          ]}
        />
      </ContentSection>

      <CtaBand title="Find a project worth running." primary={{ href: "/marketplace", label: "Explore projects" }} />
    </>
  );
}

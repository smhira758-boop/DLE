import type { Metadata } from "next";
import { Check } from "lucide-react";
import { CtaBand, ContentHero, ContentSection, NumberedSteps } from "@/components/layout/content-page";
import { LinkButton } from "@/components/ui/button";

export const metadata: Metadata = {
  title: "For creators",
  description: "Lease a digital project you own to an operator who will run and grow it, while you keep ownership.",
};

export default function ForCreatorsPage() {
  return (
    <>
      <ContentHero
        eyebrow="For creators"
        title="Put a project you own to work."
        description="You built something that works, but you do not have the time or interest to run it. Lease it to an operator who will, on terms you set, and keep ownership throughout."
      >
        <LinkButton href="/creator/projects/new" size="lg">
          List your project
        </LinkButton>
        <LinkButton href="/how-it-works" size="lg" variant="secondary">
          How it works
        </LinkButton>
      </ContentHero>

      <ContentSection eyebrow="What you get" title="Control over who runs your product, and how.">
        <ul className="grid gap-4 md:grid-cols-2">
          {[
            "Free listings during launch. No subscription is required.",
            "You review every application and choose the operator.",
            "You set the price, durations and what the operator is responsible for.",
            "Your ownership evidence stays private. Only reviewers see it.",
            "A shared workspace records the agreed terms, versions and handover.",
            "Ownership never transfers through a lease.",
          ].map((t) => (
            <li key={t} className="flex gap-3 rounded-[14px] border border-line bg-surface p-5 text-[15px] leading-relaxed text-ink-soft">
              <Check className="mt-1 size-4 shrink-0 text-amalfi" /> {t}
            </li>
          ))}
        </ul>
      </ContentSection>

      <ContentSection eyebrow="Listing a project" title="What you need to submit." muted>
        <NumberedSteps
          steps={[
            { title: "Project details", body: "A title, tagline and description, the category and how mature the project is." },
            { title: "Screenshots and a demo", body: "Real screenshots and a working demo: a live URL, a sandbox or a recorded walkthrough." },
            { title: "Operating information", body: "What the operator will do, the skills required, the time involved, running costs and the handover support you offer." },
            { title: "Performance figures (optional)", body: "Users, traffic, revenue and expenses. They are shown as creator reported unless a reviewer has checked evidence for that figure." },
            { title: "Ownership evidence", body: "Something that shows you control the project, such as a registrar record or hosting dashboard. Do not upload identity documents or passwords." },
            { title: "Lease terms", body: "Fixed rent, revenue share or a hybrid, the durations you offer, and who pays which expenses." },
          ]}
        />
      </ContentSection>

      <CtaBand title="Start a listing. It stays private until it is approved." primary={{ href: "/creator/projects/new", label: "List your project" }} />
    </>
  );
}

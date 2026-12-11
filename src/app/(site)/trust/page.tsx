import type { Metadata } from "next";
import { ShieldCheck, UserRound, FileSearch } from "lucide-react";
import { ContentHero, ContentSection, Prose } from "@/components/layout/content-page";
import { Badge } from "@/components/ui/badge";
import { siteConfig } from "@/config/site";

export const metadata: Metadata = {
  title: "Trust & review",
  description: "What the marketplace reviews before publishing a listing, what badges mean, and what we do not claim.",
};

export default function TrustPage() {
  return (
    <>
      <ContentHero
        eyebrow="Trust & review"
        title="Precise labels, and nothing more."
        description="A badge is only useful if it means exactly what it says. This page explains what is reviewed before a listing is published and what each label on the marketplace means."
      />
      <ContentSection title="The labels you will see">
        <div className="grid gap-5 md:grid-cols-3">
          <div className="rounded-[18px] border border-line bg-surface p-6">
            <Badge tone="brand" icon={<ShieldCheck />}>Ownership evidence reviewed</Badge>
            <p className="mt-4 text-[15px] leading-relaxed text-ink-soft">
              A reviewer opened the ownership evidence the creator submitted, such as a registrar, hosting or repository record,
              and found that it supports the creator&apos;s control of the project. It does not verify revenue, traffic, users or future performance.
            </p>
          </div>
          <div className="rounded-[18px] border border-line bg-surface p-6">
            <Badge tone="cream" icon={<UserRound />}>Creator reported</Badge>
            <p className="mt-4 text-[15px] leading-relaxed text-ink-soft">
              A figure supplied by the creator that has not been independently checked. Ask the creator for supporting evidence before relying on it.
            </p>
          </div>
          <div className="rounded-[18px] border border-line bg-surface p-6">
            <Badge tone="outline" icon={<FileSearch />}>Not provided</Badge>
            <p className="mt-4 text-[15px] leading-relaxed text-ink-soft">
              The creator did not supply this figure. A figure marked <span className="font-medium text-ink">Evidence reviewed</span> means a reviewer saw evidence for that specific figure.
            </p>
          </div>
        </div>
      </ContentSection>
      <ContentSection title="The review process" muted>
        <Prose>
          <ul>
            <li>Every listing needs screenshots, a functionality demo, operating information, lease terms and at least one ownership evidence file before it can be submitted.</li>
            <li>A person reviews the evidence. A listing can only be approved after at least one evidence item has been marked as reviewed.</li>
            <li>Reviewers can approve a listing, request changes, reject it, pause it or archive it. Every decision is logged with a timestamp.</li>
            <li>Published listings are locked. To change one, the creator moves it back to draft and it is reviewed again.</li>
            <li>Anyone signed in can report a listing. Reports are read only by moderators.</li>
          </ul>
          <h2>Your responsibility</h2>
          <p>
            Review is a filter, not a guarantee. Before you lease, speak with the creator, check the product yourself and put your
            arrangement in a written agreement suitable for your jurisdiction. The platform does not hold funds or provide escrow.
          </p>
          <p>
            To report a concern, use the report link on any listing
            {siteConfig.contactEmail ? (
              <>
                {" "}or contact{" "}
                <a className="text-amalfi hover:underline" href={`mailto:${siteConfig.contactEmail}`}>
                  {siteConfig.contactEmail}
                </a>
              </>
            ) : null}
            .
          </p>
        </Prose>
      </ContentSection>
    </>
  );
}

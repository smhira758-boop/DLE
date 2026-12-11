import type { Metadata } from "next";
import { Prose } from "@/components/layout/content-page";
import { Notice } from "@/components/ui/notice";
import { siteConfig } from "@/config/site";

export const metadata: Metadata = { title: "Privacy" };

export default function PrivacyPage() {
  return (
    <div className="container-page py-16 sm:py-20">
      <p className="eyebrow">Legal</p>
      <h1 className="mt-3 text-[36px] font-semibold tracking-tight text-ink sm:text-[46px]">Privacy notice</h1>
      <Notice tone="warning" className="mt-8 max-w-[720px]" title="Draft for launch review">
        This describes what the application stores today. It must be reviewed by a qualified professional before public launch.
      </Notice>
      <div className="mt-10">
        <Prose>
          <h2>What we store</h2>
          <ul>
            <li>Account: your email address and a securely hashed password, managed by our authentication provider. Your email is never shown publicly.</li>
            <li>Public profile: a display name (anonymous until you change it), your roles, niches and region, and a headline, bio and website if you provide them.</li>
            <li>Private details: your legal name and phone number, if you provide them, plus what you are looking for as an operator (skills, hours and budget). Only you and moderators can see these.</li>
            <li>Plan: which DLE subscription you are on. Payment details stay with the payment provider.</li>
            <li>Listings: project details, screenshots, demos, figures and lease terms you submit.</li>
            <li>Ownership evidence: files stored privately and visible only to you and reviewers.</li>
            <li>Applications, lease records, notes and notifications, visible only to the people involved and moderators.</li>
          </ul>
          <h2>What we do not collect</h2>
          <p>We do not collect payment card details or identity documents, and we ask you never to upload passwords or keys.</p>
          <h2>Contact</h2>
          <p>
            {siteConfig.contactEmail ? (
              <>
                For questions or deletion requests, contact{" "}
                <a className="text-amalfi hover:underline" href={`mailto:${siteConfig.contactEmail}`}>
                  {siteConfig.contactEmail}
                </a>
                .
              </>
            ) : (
              "For questions or deletion requests, contact us through the report link on any listing or from your account settings."
            )}
          </p>
        </Prose>
      </div>
    </div>
  );
}

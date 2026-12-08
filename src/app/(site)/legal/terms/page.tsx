import type { Metadata } from "next";
import { Prose } from "@/components/layout/content-page";
import { Notice } from "@/components/ui/notice";
import { siteConfig } from "@/config/site";

export const metadata: Metadata = { title: "Terms" };

export default function TermsPage() {
  return (
    <div className="container-page py-16 sm:py-20">
      <p className="eyebrow">Legal</p>
      <h1 className="mt-3 text-[36px] font-semibold tracking-tight text-ink sm:text-[46px]">Terms of use</h1>
      <Notice tone="warning" className="mt-8 max-w-[720px]" title="Draft for launch review">
        This summary describes how the platform works. It must be replaced with terms reviewed by a qualified lawyer before public launch.
      </Notice>
      <div className="mt-10">
        <Prose>
          <h2>What {siteConfig.name} is</h2>
          <p>
            A marketplace where creators list digital projects they own and operators apply to lease and operate them. The platform
            provides listing, application and coordination tools. It is not a party to any lease between users.
          </p>
          <h2>No payments, escrow or contract execution</h2>
          <p>
            The platform does not collect, hold or release payments, does not provide escrow, and does not create legally executed
            agreements. Acknowledging a terms record in the lease workspace is a record of what the parties discussed, not an
            electronic signature.
          </p>
          <h2>No guarantees</h2>
          <p>
            Listings describe opportunities. The platform does not guarantee income, returns, traffic or the performance of any
            project. Figures are creator reported unless explicitly labelled as evidence reviewed.
          </p>
          <h2>Ownership</h2>
          <p>A lease grants permission to operate under agreed terms. It never transfers ownership. Any sale is negotiated separately.</p>
          <h2>Your obligations</h2>
          <ul>
            <li>Only list projects you own or are authorised to lease.</li>
            <li>Provide accurate information and keep it up to date.</li>
            <li>Do not upload passwords, payment card details or identity documents.</li>
            <li>Do not misuse access granted during a handover.</li>
          </ul>
          <h2>Moderation</h2>
          <p>We may decline, pause or remove listings and suspend accounts that break these terms or put other users at risk.</p>
        </Prose>
      </div>
    </div>
  );
}

import type { Metadata } from "next";
import { BasicsForm } from "@/components/forms/listing/step-forms";
import { WizardNav } from "@/components/forms/listing/wizard-nav";
import { Notice } from "@/components/ui/notice";
import { PageHeader } from "@/components/ui/misc";
import { createProject } from "@/app/actions/creator";
import { requireUser } from "@/lib/auth/session";

export const metadata: Metadata = { title: "New listing" };

export default async function NewProjectPage() {
  const user = await requireUser("/creator/projects/new");
  return (
    <>
      <PageHeader
        eyebrow="New listing"
        title="Describe your project"
        description="Start with the basics. Your listing is saved as a private draft, and nothing is published until a reviewer approves it."
      />
      {user.profile?.suspended_at ? (
        <Notice tone="danger" title="Account suspended">
          Suspended accounts cannot create listings.
        </Notice>
      ) : (
        <div className="grid gap-8 xl:grid-cols-[220px_minmax(0,1fr)]">
          <WizardNav projectId={null} current="basics" states={null} />
          <div className="rounded-[var(--radius-card)] border border-line bg-surface p-5 sm:p-8">
            <h2 className="text-lg font-semibold text-ink">Basic information</h2>
            <p className="mt-1 mb-7 text-sm text-muted">What the product is, who it serves and how mature it is.</p>
            <BasicsForm action={createProject} />
          </div>
        </div>
      )}
    </>
  );
}

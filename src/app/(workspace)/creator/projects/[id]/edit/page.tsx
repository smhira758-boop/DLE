import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Check, ChevronLeft, Circle, Eye } from "lucide-react";
import { LinkButton } from "@/components/ui/button";
import { ConfirmAction } from "@/components/ui/confirm-action";
import { UpgradeButton } from "@/components/plans/upgrade-dialog";
import { atLeast } from "@/lib/plans";
import { getPlan } from "@/lib/queries/plan";
import { Notice } from "@/components/ui/notice";
import { PageHeader } from "@/components/ui/misc";
import { ProjectStatusBadge } from "@/components/ui/status-badge";
import { DemoForm } from "@/components/forms/listing/media-step";
import { BasicsForm, MetricsForm, OperationsForm, TermsForm } from "@/components/forms/listing/step-forms";
import { EvidenceManager, MediaManager } from "@/components/forms/listing/uploaders";
import { WizardNav } from "@/components/forms/listing/wizard-nav";
import {
  saveBasics,
  saveLeaseTerms,
  saveMetrics,
  saveOperations,
  submitForReview,
} from "@/app/actions/creator";
import { requireUser } from "@/lib/auth/session";
import { LISTING_STEPS, listingRequirements, parseStep, stepStates, type ListingStepKey } from "@/lib/listing-steps";
import { getOwnedProject } from "@/lib/queries/projects";

export const metadata: Metadata = { title: "Edit listing" };

const DESCRIPTIONS: Record<ListingStepKey, string> = {
  basics: "What the product is, who it serves and how mature it is.",
  media: "Screenshots and a functionality demo let operators see the real product.",
  operations: "What running this product involves, so operators know what they are taking on.",
  performance: "Optional figures. They are always labelled as creator reported.",
  evidence: "Private proof that you own or control the project. Required for review.",
  terms: "Your proposed price, duration and who pays for what.",
  review: "Check everything is in place, then submit your listing for review.",
};

export default async function EditProjectPage({ params, searchParams }: PageProps<"/creator/projects/[id]/edit">) {
  const { id } = await params;
  const sp = await searchParams;
  const user = await requireUser(`/creator/projects/${id}/edit`);
  const bundle = await getOwnedProject(id, user.id);
  if (!bundle) notFound();

  const { project, media, metrics, terms, evidence, reviews } = bundle;
  const step = parseStep(sp.step);
  const editable = project.status === "draft" || project.status === "changes_requested";
  const data = { project, media, metrics, evidence, terms };
  const states = stepStates(data);
  const idx = LISTING_STEPS.findIndex((s) => s.key === step);
  const back = idx > 0 ? `/creator/projects/${project.id}/edit?step=${LISTING_STEPS[idx - 1]!.key}` : `/creator/projects/${project.id}`;
  const next = idx < LISTING_STEPS.length - 1 ? `/creator/projects/${project.id}/edit?step=${LISTING_STEPS[idx + 1]!.key}` : null;
  const latestFeedback = reviews.find((r) => r.action === "changes_requested" && r.note);
  const label = LISTING_STEPS[idx]!.label;

  let body: React.ReactNode;
  if (!editable) {
    body = (
      <Notice tone="warning" title="This listing is locked">
        Listings can be edited while they are drafts or when changes are requested. Go to the listing page to withdraw or
        unpublish it first.
      </Notice>
    );
  } else if (step === "basics") {
    body = <BasicsForm action={saveBasics.bind(null, project.id)} project={project} />;
  } else if (step === "media") {
    body = (
      <div className="space-y-10">
        <MediaManager projectId={project.id} userId={user.id} media={media} />
        <div className="border-t border-line pt-8">
          <DemoForm projectId={project.id} demoUrl={project.demo_url} back={back} />
        </div>
      </div>
    );
  } else if (step === "operations") {
    body = <OperationsForm action={saveOperations.bind(null, project.id)} project={project} back={back} />;
  } else if (step === "performance") {
    body = <MetricsForm action={saveMetrics.bind(null, project.id)} metrics={metrics} back={back} />;
  } else if (step === "evidence") {
    body = (
      <div className="space-y-8">
        <EvidenceManager projectId={project.id} userId={user.id} evidence={evidence} />
        <div className="flex flex-wrap items-center gap-3 border-t border-line pt-6">
          <LinkButton href={next!} variant="brand">
            Continue to lease terms
          </LinkButton>
          <LinkButton href={back} variant="ghost">
            Back
          </LinkButton>
        </div>
      </div>
    );
  } else if (step === "terms") {
    body = <TermsForm action={saveLeaseTerms.bind(null, project.id)} terms={terms} back={back} />;
  } else {
    const reqs = listingRequirements(data);
    const ready = reqs.every((r) => r.met);
    const submit = submitForReview.bind(null, project.id);
    const { plan } = await getPlan();
    body = (
      <div className="space-y-7">
        <ul className="divide-y divide-line rounded-[14px] border border-line">
          {reqs.map((r) => (
            <li key={r.label} className="flex items-center gap-3 px-4 py-3 text-sm">
              {r.met ? (
                <span className="flex size-5 items-center justify-center rounded-full bg-success-soft text-success">
                  <Check className="size-3.5" strokeWidth={3} />
                </span>
              ) : (
                <Circle className="size-5 text-line-strong" />
              )}
              <span className={r.met ? "text-ink" : "text-ink-soft"}>{r.label}</span>
              {!r.met ? (
                <Link href={`/creator/projects/${project.id}/edit?step=${r.step}`} className="ml-auto text-[13px] font-medium text-amalfi hover:underline">
                  Fix
                </Link>
              ) : null}
            </li>
          ))}
        </ul>
        <Notice tone="trust" title="What happens after you submit">
          A reviewer checks your ownership evidence and listing. You will be notified when it is approved, or if changes
          are needed. While under review, the listing is locked; you can withdraw it at any time.
        </Notice>
        <div className="flex flex-wrap items-center gap-3 border-t border-line pt-6">
          {atLeast(plan, "basic") ? (
          <ConfirmAction
            action={submit}
            label="Submit for review"
            variant="primary"
            size="md"
            confirmVariant="brand"
            title="Submit this listing for review?"
            description="The listing will be locked while it is reviewed. Nothing becomes public until it is approved."
            confirmLabel="Submit for review"
            disabled={!ready}
          />
          ) : (
            <UpgradeButton plan="basic" feature="submit_listing" variant="primary">
              Submit for review
            </UpgradeButton>
          )}
          <LinkButton href={`/projects/${project.slug}`} variant="secondary" icon={<Eye />}>
            Preview listing
          </LinkButton>
          <LinkButton href="/creator/projects" variant="ghost">
            Save as draft and exit
          </LinkButton>
        </div>
      </div>
    );
  }

  return (
    <>
      <Link href={`/creator/projects/${project.id}`} className="inline-flex items-center gap-1 text-sm text-muted hover:text-ink">
        <ChevronLeft className="size-4" /> {project.title}
      </Link>
      <PageHeader className="mt-3" title="Edit listing" actions={<ProjectStatusBadge status={project.status} />} />
      {latestFeedback && project.status === "changes_requested" ? (
        <Notice tone="warning" title="Changes requested by the reviewer" className="mb-6">
          {latestFeedback.note}
        </Notice>
      ) : null}
      <div className="grid gap-8 xl:grid-cols-[220px_minmax(0,1fr)]">
        <WizardNav projectId={project.id} current={step} states={states} />
        <div className="min-w-0 rounded-[var(--radius-card)] border border-line bg-surface p-5 sm:p-8">
          <h2 className="text-lg font-semibold text-ink">{label}</h2>
          <p className="mt-1 mb-7 text-sm text-muted">{DESCRIPTIONS[step]}</p>
          {body}
        </div>
      </div>
    </>
  );
}

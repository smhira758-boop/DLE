import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { LinkButton } from "@/components/ui/button";
import { Card, CardBody } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { ApplicationStatusBadge } from "@/components/ui/status-badge";
import { ApplicationForm } from "@/components/forms/application-form";
import { LeaseSummary } from "@/components/project/project-sections";
import { requireUser } from "@/lib/auth/session";
import { getProjectBySlug, getViewerContext } from "@/lib/queries/projects";
import { UpgradeButton } from "@/components/plans/upgrade-dialog";
import { atLeast } from "@/lib/plans";
import { getPlan } from "@/lib/queries/plan";

export const metadata: Metadata = { title: "Apply to operate", robots: { index: false } };

export default async function ApplyPage({ params }: PageProps<"/projects/[slug]/apply">) {
  const { slug } = await params;
  const user = await requireUser(`/projects/${slug}/apply`);
  const bundle = await getProjectBySlug(slug);
  if (!bundle) notFound();
  const { project, terms } = bundle;
  const [viewer, { plan }] = await Promise.all([getViewerContext(project.id, user.id), getPlan()]);

  let body: React.ReactNode;
  if (project.creator_id === user.id) {
    body = (
      <EmptyState
        title="This is your listing"
        description="Creators cannot apply to operate their own projects."
        action={<LinkButton href={`/creator/projects/${project.id}`}>Manage listing</LinkButton>}
      />
    );
  } else if (project.status !== "published") {
    body = (
      <EmptyState
        title="Applications are closed"
        description="This listing is not currently accepting applications."
        action={<LinkButton href="/marketplace" variant="secondary">Explore other projects</LinkButton>}
      />
    );
  } else if (viewer.application) {
    body = (
      <EmptyState
        title="You have already applied"
        description={
          <span className="inline-flex items-center gap-2">
            Current status: <ApplicationStatusBadge status={viewer.application.status} />
          </span>
        }
        action={<LinkButton href="/operator/applications">View your applications</LinkButton>}
      />
    );
  } else if (user.profile?.suspended_at) {
    body = <EmptyState title="Account suspended" description="Suspended accounts cannot submit applications." />;
  } else if (!atLeast(plan, "basic")) {
    body = (
      <EmptyState
        title="Applying needs the Basic plan"
        description="Browsing and saving projects are free. Sending applications to operate a project is part of Basic."
        action={
          <UpgradeButton plan="basic" feature="apply">
            See what Basic includes
          </UpgradeButton>
        }
      />
    );
  } else {
    body = (
      <ApplicationForm
        projectId={project.id}
        projectSlug={project.slug}
        projectTitle={project.title}
        durations={terms?.available_durations ?? []}
        allowsCustom={terms?.allows_custom_duration ?? false}
      />
    );
  }

  return (
    <div className="container-page pt-8 pb-24 sm:pt-12">
      <Link href={`/projects/${project.slug}`} className="inline-flex items-center gap-1 text-sm text-muted hover:text-ink">
        <ChevronLeft className="size-4" /> Back to {project.title}
      </Link>
      <div className="mt-6 grid gap-10 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="min-w-0">
          <p className="eyebrow">Application</p>
          <h1 className="mt-3 text-[32px] leading-tight font-semibold tracking-tight text-ink sm:text-[40px]">
            Apply to operate {project.title}
          </h1>
          <p className="mt-3 max-w-2xl text-[15px] leading-relaxed text-muted">
            Tell the creator who you are and how you would run the product. Only the creator and the moderation team can
            read your application.
          </p>
          <div className="mt-10">{body}</div>
        </div>
        <aside className="space-y-4 lg:sticky lg:top-24 lg:self-start">
          {terms ? (
            <Card>
              <CardBody>
                <LeaseSummary terms={terms} />
              </CardBody>
            </Card>
          ) : null}
          <Card>
            <CardBody className="space-y-3 text-sm leading-relaxed text-ink-soft">
              <p className="font-medium text-ink">What happens next</p>
              <ol className="list-decimal space-y-2 pl-4 text-muted">
                <li>The creator reviews your application.</li>
                <li>If accepted, a shared lease workspace opens for you both.</li>
                <li>You agree a written terms record and complete the handover together.</li>
              </ol>
              <p className="text-xs text-muted">
                No payment is taken by the platform. Submitting an application is not a commitment to lease.
              </p>
            </CardBody>
          </Card>
        </aside>
      </div>
    </div>
  );
}

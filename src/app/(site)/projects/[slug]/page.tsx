import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowUpRight, ChevronRight, CirclePlay, Clock, ExternalLink, Info, Pencil } from "lucide-react";
import { LinkButton } from "@/components/ui/button";
import { Card, CardBody } from "@/components/ui/card";
import { Notice } from "@/components/ui/notice";
import { Avatar } from "@/components/ui/misc";
import { ApplicationStatusBadge, ProjectStatusBadge } from "@/components/ui/status-badge";
import { Badge } from "@/components/ui/badge";
import { Gallery } from "@/components/project/gallery";
import { ProjectCover } from "@/components/project/project-cover";
import { ReportListing, SaveButton } from "@/components/project/project-actions";
import { DemoBadge, OwnershipReviewedBadge } from "@/components/project/review-badges";
import { LeaseSummary, MemberSince, MetricsTable, Section, TermsDetails, TextBlock } from "@/components/project/project-sections";
import { getSessionUser } from "@/lib/auth/session";
import { formatDate } from "@/lib/format";
import { categoryLabel, stageLabel } from "@/lib/labels";
import { getProjectBySlug, getViewerContext } from "@/lib/queries/projects";
import { UpgradeButton } from "@/components/plans/upgrade-dialog";
import { ProBadge } from "@/components/plans/pro-badge";
import { atLeast } from "@/lib/plans";
import { getPlan, getProUserIds } from "@/lib/queries/plan";
import { publicMediaUrl } from "@/lib/storage";

export async function generateMetadata({ params }: PageProps<"/projects/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const bundle = await getProjectBySlug(slug);
  if (!bundle) return { title: "Project not found" };
  const { project, media } = bundle;
  const cover = publicMediaUrl(media.find((m) => m.media_type === "image")?.file_path);
  const indexable = project.status === "published" && !project.is_demo;
  return {
    title: project.title,
    description: project.tagline,
    alternates: { canonical: `/projects/${project.slug}` },
    robots: indexable ? undefined : { index: false, follow: false },
    openGraph: { title: project.title, description: project.tagline, images: cover ? [{ url: cover }] : undefined },
  };
}

export default async function ProjectPage({ params }: PageProps<"/projects/[slug]">) {
  const { slug } = await params;
  const bundle = await getProjectBySlug(slug);
  if (!bundle) notFound();

  const { project, media, metrics, metricFlags, terms, creator, creatorPublishedCount } = bundle;
  const user = await getSessionUser();
  const [viewer, { plan }, pros] = await Promise.all([
    getViewerContext(project.id, user?.id ?? null),
    getPlan(),
    getProUserIds([project.creator_id]),
  ]);
  const creatorIsPro = pros.has(project.creator_id);
  const hasBasic = atLeast(plan, "basic");
  const isOwner = user?.id === project.creator_id;
  const isPublished = project.status === "published";
  const path = `/projects/${project.slug}`;
  const video = media.find((m) => m.media_type === "video");
  const hasImages = media.some((m) => m.media_type === "image");

  const applyArea = (() => {
    if (isOwner) {
      return (
        <LinkButton href={`/creator/projects/${project.id}`} variant="secondary" className="w-full" icon={<Pencil />}>
          Manage this listing
        </LinkButton>
      );
    }
    if (!isPublished) {
      return <p className="text-sm text-muted">This listing is not currently accepting applications.</p>;
    }
    if (viewer.application) {
      return (
        <div className="space-y-3">
          <div className="flex items-center justify-between rounded-[12px] bg-mist px-4 py-3 text-sm">
            <span className="text-ink-soft">Your application</span>
            <ApplicationStatusBadge status={viewer.application.status} />
          </div>
          <LinkButton href="/operator/applications" variant="secondary" className="w-full">
            View your applications
          </LinkButton>
        </div>
      );
    }
    if (user && !hasBasic) {
      return (
        <UpgradeButton plan="basic" feature="apply" variant="primary" size="lg" className="w-full">
          Apply to operate this project
        </UpgradeButton>
      );
    }
    return (
      <LinkButton
        href={user ? `${path}/apply` : `/auth/sign-in?next=${encodeURIComponent(`${path}/apply`)}`}
        size="lg"
        className="w-full"
      >
        Apply to operate this project
      </LinkButton>
    );
  })();

  return (
    <article className="pb-24">
      {!isPublished ? (
        <div className="border-b border-line bg-mist">
          <div className="container-page flex flex-wrap items-center gap-3 py-3 text-sm text-ink">
            <Info className="size-4 text-[#7a5c00]" />
            <span>
              {isOwner ? "Preview of your listing. It is not visible to the public." : "This listing is not publicly visible."}
            </span>
            <ProjectStatusBadge status={project.status} />
          </div>
        </div>
      ) : null}

      <div className="container-page pt-8 sm:pt-12">
        <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-[13px] text-muted">
          <Link href="/marketplace" className="hover:text-ink">
            Marketplace
          </Link>
          <ChevronRight className="size-3.5" aria-hidden />
          <Link href={`/marketplace?category=${project.category}`} className="hover:text-ink">
            {categoryLabel(project.category)}
          </Link>
        </nav>

        <header className="mt-6 flex flex-wrap items-end justify-between gap-6 border-b border-line pb-10">
          <div className="max-w-3xl">
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone="outline">{categoryLabel(project.category)}</Badge>
              <Badge tone="outline">{stageLabel(project.project_stage)}</Badge>
              {project.ownership_evidence_reviewed ? <OwnershipReviewedBadge /> : null}
              {project.is_demo ? <DemoBadge /> : null}
            </div>
            <h1 className="mt-5 text-[38px] leading-[1.05] font-semibold tracking-tight text-ink sm:text-[56px]">
              {project.title}
            </h1>
            <p className="mt-4 text-lg leading-relaxed text-ink-soft">{project.tagline}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {project.website_url ? (
              <a
                href={project.website_url}
                target="_blank"
                rel="nofollow noopener noreferrer ugc"
                className="inline-flex h-10 items-center gap-2 rounded-full px-4 text-sm font-medium text-amalfi hover:bg-amalfi-soft"
              >
                Visit website <ExternalLink className="size-4" />
              </a>
            ) : null}
            {isPublished && !isOwner ? (
              <SaveButton projectId={project.id} initialSaved={viewer.saved} signedIn={Boolean(user)} nextPath={path} />
            ) : null}
          </div>
        </header>

        <div className="mt-10 grid gap-12 lg:grid-cols-[minmax(0,1fr)_360px]">
          <div className="min-w-0 space-y-10">
            {hasImages ? (
              <Gallery media={media} title={project.title} />
            ) : (
              <ProjectCover title={project.title} category={project.category} coverPath={null} className="aspect-[16/9] rounded-[16px] border border-line" />
            )}

            {project.demo_url || video ? (
              <div className="flex flex-wrap items-center gap-3 rounded-[14px] border border-line bg-surface p-4">
                <span className="flex size-10 items-center justify-center rounded-full bg-sea-soft text-amalfi">
                  <CirclePlay className="size-5" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-ink">Functionality demo</p>
                  <p className="text-xs text-muted">Provided by the creator to show how the product works.</p>
                </div>
                {project.demo_url ? (
                  <a
                    href={project.demo_url}
                    target="_blank"
                    rel="nofollow noopener noreferrer ugc"
                    className="inline-flex items-center gap-1.5 text-sm font-medium text-amalfi hover:underline"
                  >
                    Open demo <ArrowUpRight className="size-4" />
                  </a>
                ) : null}
              </div>
            ) : null}
            {video ? (
              <video
                controls
                preload="metadata"
                className="w-full rounded-[14px] border border-line bg-ink"
                src={publicMediaUrl(video.file_path) ?? undefined}
              >
                <track kind="captions" />
              </video>
            ) : null}

            <Section id="overview" title="Project overview">
              <TextBlock value={project.description} />
              <dl className="mt-8 grid gap-px overflow-hidden rounded-[14px] border border-line bg-line sm:grid-cols-2">
                {[
                  ["Maturity", stageLabel(project.project_stage)],
                  ["Category", categoryLabel(project.category)],
                  ["Target audience", project.target_audience || "Not provided"],
                  ["Published", formatDate(project.published_at)],
                ].map(([k, v]) => (
                  <div key={k} className="bg-surface px-5 py-4">
                    <dt className="text-xs text-muted">{k}</dt>
                    <dd className="mt-1 text-sm text-ink">{v}</dd>
                  </div>
                ))}
              </dl>
              {project.tech_stack.length ? (
                <div className="mt-6">
                  <h3 className="text-[13px] font-medium text-muted">Tech stack</h3>
                  <ul className="mt-2 flex flex-wrap gap-2">
                    {project.tech_stack.map((t) => (
                      <li key={t} className="rounded-full border border-line bg-surface px-3 py-1 font-mono text-xs text-ink-soft">
                        {t}
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}
            </Section>

            <Section
              id="operating"
              title="Operating information"
              description="What the operator would be responsible for, as described by the creator."
            >
              <div className="grid gap-8 md:grid-cols-2">
                <div>
                  <h3 className="text-[13px] font-medium text-muted">Operator responsibilities</h3>
                  <div className="mt-2">
                    <TextBlock value={project.operating_tasks} />
                  </div>
                </div>
                <div>
                  <h3 className="text-[13px] font-medium text-muted">Handover support</h3>
                  <div className="mt-2">
                    <TextBlock value={project.handover_support} />
                  </div>
                </div>
                <div>
                  <h3 className="text-[13px] font-medium text-muted">Operating costs</h3>
                  <div className="mt-2">
                    <TextBlock value={project.operating_costs} />
                  </div>
                </div>
                <div>
                  <h3 className="text-[13px] font-medium text-muted">Estimated time commitment</h3>
                  <p className="mt-2 flex items-center gap-2 text-[15px] text-ink-soft">
                    <Clock className="size-4 text-muted" /> {project.time_commitment || "Not provided"}
                  </p>
                  <h3 className="mt-6 text-[13px] font-medium text-muted">Skills required</h3>
                  {project.required_skills.length ? (
                    <ul className="mt-2 flex flex-wrap gap-2">
                      {project.required_skills.map((s) => (
                        <li key={s} className="rounded-full bg-mist px-3 py-1 text-xs text-ink-soft">
                          {s}
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="mt-2 text-sm text-muted italic">Not provided</p>
                  )}
                </div>
              </div>
            </Section>

            <Section
              id="performance"
              title="Performance information"
              description="Optional figures supplied by the creator. Each figure shows its evidence status. Reviewing ownership evidence does not verify these figures."
            >
              <MetricsTable
                metrics={metrics}
                flags={metricFlags}
                unlock={
                  user ? (
                    <UpgradeButton plan="basic" feature="metric_values" variant="secondary" size="sm">
                      Unlock with Basic
                    </UpgradeButton>
                  ) : (
                    <LinkButton href={`/auth/sign-in?next=${encodeURIComponent(path)}`} variant="secondary" size="sm">
                      Sign in to unlock with Basic
                    </LinkButton>
                  )
                }
              />
            </Section>

            {terms ? (
              <Section id="terms" title="Lease terms" description="The creator's proposed terms. Final terms are recorded with the operator after an application is accepted.">
                <TermsDetails terms={terms} />
              </Section>
            ) : null}
          </div>

          <aside className="space-y-5 lg:sticky lg:top-24 lg:self-start">
            <Card>
              <CardBody className="space-y-6">
                {terms ? <LeaseSummary terms={terms} /> : <p className="text-sm text-muted">Lease terms not provided yet.</p>}
                {applyArea}
                <p className="text-xs leading-relaxed text-muted">
                  Applying does not create a contract. If the creator accepts, you will both coordinate terms and handover in a
                  shared lease workspace. The creator keeps ownership.
                </p>
              </CardBody>
            </Card>

            {creator ? (
              <Card>
                <CardBody>
                  <p className="eyebrow">Creator</p>
                  <div className="mt-4 flex items-center gap-3">
                    <Avatar name={creator.display_name} id={creator.id} size="lg" />
                    <div className="min-w-0">
                      <p className="flex items-center gap-2 font-medium text-ink">
                        <Link href={`/u/${creator.handle}`} className="truncate hover:underline">
                          {creator.display_name || "Creator"}
                        </Link>
                        {creatorIsPro ? <ProBadge /> : null}
                      </p>
                      {creator.headline ? <p className="truncate text-sm text-muted">{creator.headline}</p> : null}
                    </div>
                  </div>
                  {creator.bio ? <p className="mt-4 line-clamp-4 text-sm leading-relaxed text-ink-soft">{creator.bio}</p> : null}
                  <div className="mt-4 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
                    <MemberSince date={creator.created_at} />
                    <span>
                      {creatorPublishedCount} published {creatorPublishedCount === 1 ? "listing" : "listings"}
                    </span>
                  </div>
                  <p className="mt-4 text-xs leading-relaxed text-muted">
                    Private contact details are never shown publicly. Once an application is accepted, both parties coordinate in a
                    shared lease workspace.
                  </p>
                </CardBody>
              </Card>
            ) : null}

            <Notice tone="trust" title="What has been reviewed">
              {project.ownership_evidence_reviewed
                ? "A reviewer checked the ownership evidence for this listing. Revenue, traffic and user figures are not verified unless marked “Evidence reviewed”."
                : "Ownership evidence has not been reviewed for this listing."}
            </Notice>

            {isPublished && !isOwner ? (
              <div className="px-1">
                <ReportListing projectId={project.id} signedIn={Boolean(user)} nextPath={path} />
              </div>
            ) : null}
          </aside>
        </div>
      </div>
    </article>
  );
}

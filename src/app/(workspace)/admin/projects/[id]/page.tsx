import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Archive, Check, ChevronLeft, ExternalLink, FileText, Pause, Pencil, Play, RotateCcw, X } from "lucide-react";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { ConfirmAction } from "@/components/ui/confirm-action";
import { DefinitionList, PageHeader } from "@/components/ui/misc";
import { Notice } from "@/components/ui/notice";
import { ProjectStatusBadge, ReportStatusBadge, ReviewStatusBadge } from "@/components/ui/status-badge";
import { MetricEvidenceBadge, TermsDetails, TextBlock } from "@/components/project/project-sections";
import { DemoBadge } from "@/components/project/review-badges";
import { moderateProject, reviewEvidence, setMetricEvidence } from "@/app/actions/admin";
import { requireAdmin } from "@/lib/auth/session";
import { formatDate, formatDateTime, formatDurations, formatLeasePrice, formatMoney, formatNumber } from "@/lib/format";
import { EVIDENCE_TYPE_LABELS, METRIC_LABELS, MONEY_METRICS, categoryLabel, stageLabel } from "@/lib/labels";
import { listReports, signEvidenceUrls } from "@/lib/queries/admin";
import { publicMediaUrl } from "@/lib/storage";
import { createClient } from "@/lib/supabase/server";
import type { LeaseTerms, Profile, Project, ProjectEvidence, ProjectMedia, ProjectMetric, ProjectReview } from "@/types/domain";

export const metadata: Metadata = { title: "Review listing" };

export default async function AdminProjectReviewPage({ params }: PageProps<"/admin/projects/[id]">) {
  await requireAdmin();
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const supabase = await createClient();
  const { data: projectRow } = await supabase.from("projects").select("*").eq("id", id).maybeSingle();
  if (!projectRow) notFound();
  const project = projectRow as Project;

  const [media, evidence, metrics, terms, reviews, creator, reports] = await Promise.all([
    supabase.from("project_media").select("*").eq("project_id", id).order("sort_order"),
    supabase.from("project_evidence").select("*").eq("project_id", id).order("created_at"),
    supabase.from("project_metrics").select("*").eq("project_id", id),
    supabase.from("lease_terms").select("*").eq("project_id", id).maybeSingle(),
    supabase.from("project_reviews").select("*").eq("project_id", id).order("created_at", { ascending: false }),
    supabase.from("admin_profiles").select("*").eq("id", project.creator_id).maybeSingle(),
    listReports("all", id),
  ]);
  const mediaRows = (media.data ?? []) as ProjectMedia[];
  const evidenceRows = (evidence.data ?? []) as ProjectEvidence[];
  const metricRows = (metrics.data ?? []) as ProjectMetric[];
  const termsRow = (terms.data as LeaseTerms | null) ?? null;
  const reviewRows = (reviews.data ?? []) as ProjectReview[];
  const creatorRow = creator.data as Profile | null;
  const signed = await signEvidenceUrls(evidenceRows.map((e) => e.storage_path));
  const hasReviewedEvidence = evidenceRows.some((e) => e.review_status === "reviewed");
  const video = mediaRows.find((m) => m.media_type === "video");

  const moderation: React.ReactNode[] = [];
  if (project.status === "pending_review") {
    moderation.push(
      <ConfirmAction
        key="approve"
        action={moderateProject.bind(null, project.id, "approve")}
        label="Approve and publish"
        icon={<Check />}
        variant="brand"
        size="md"
        title="Approve this listing?"
        description="It will be published with the badge “Ownership evidence reviewed”. Revenue and other figures stay labelled as creator reported unless you mark them reviewed."
        note={{ label: "Note for the creator" }}
        confirmLabel="Approve and publish"
        disabled={!hasReviewedEvidence}
      />,
      <ConfirmAction
        key="changes"
        action={moderateProject.bind(null, project.id, "request_changes")}
        label="Request changes"
        icon={<Pencil />}
        size="md"
        title="Request changes"
        description="The listing returns to the creator for editing. Explain exactly what needs to change."
        note={{ label: "What should change?", minLength: 5 }}
        confirmLabel="Send request"
      />,
      <ConfirmAction
        key="reject"
        action={moderateProject.bind(null, project.id, "reject")}
        label="Reject"
        icon={<X />}
        variant="danger"
        size="md"
        title="Reject this listing?"
        description="The creator will be notified. Rejected listings cannot be resubmitted."
        note={{ label: "Reason (shown to the creator)", minLength: 5 }}
        confirmLabel="Reject listing"
      />,
    );
  }
  if (project.status === "published") {
    moderation.push(
      <ConfirmAction
        key="pause"
        action={moderateProject.bind(null, project.id, "pause")}
        label="Pause listing"
        icon={<Pause />}
        size="md"
        title="Pause this listing?"
        description="It will be hidden from the marketplace. The creator cannot resume it until you do."
        note={{ label: "Reason (shown to the creator)", minLength: 5 }}
        confirmLabel="Pause listing"
      />,
    );
  }
  if (project.status === "paused") {
    moderation.push(
      <ConfirmAction
        key="unpause"
        action={moderateProject.bind(null, project.id, "unpause")}
        label="Make visible again"
        icon={<Play />}
        variant="brand"
        size="md"
        title="Make this listing visible again?"
        note={{ label: "Note for the creator" }}
        confirmLabel="Make visible"
      />,
    );
  }
  if (project.status !== "archived") {
    moderation.push(
      <ConfirmAction
        key="archive"
        action={moderateProject.bind(null, project.id, "archive")}
        label="Archive"
        icon={<Archive />}
        variant="ghost"
        size="md"
        title="Archive this listing?"
        description="Archived listings are permanently hidden from the marketplace. Existing lease records are kept."
        note={{ label: "Reason", minLength: 5 }}
        confirmLabel="Archive listing"
        confirmVariant="danger"
      />,
    );
  }

  return (
    <>
      <Link href="/admin/projects" className="inline-flex items-center gap-1 text-sm text-muted hover:text-ink">
        <ChevronLeft className="size-4" /> Listings
      </Link>
      <PageHeader
        className="mt-3"
        title={project.title}
        description={project.tagline}
        actions={
          <>
            <ProjectStatusBadge status={project.status} />
            {project.is_demo ? <DemoBadge /> : null}
          </>
        }
      />

      {moderation.length ? (
        <div className="mb-3 flex flex-wrap gap-2">{moderation}</div>
      ) : null}
      {project.status === "pending_review" && !hasReviewedEvidence ? (
        <p className="mb-6 text-xs text-muted">Approval is enabled once at least one ownership evidence item is marked as reviewed.</p>
      ) : (
        <div className="mb-6" />
      )}

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="min-w-0 space-y-6">
          <Card>
            <CardHeader title="Private ownership evidence" description="Links expire after 5 minutes. Never share them." />
            {evidenceRows.length ? (
              <ul className="divide-y divide-line">
                {evidenceRows.map((ev) => (
                  <li key={ev.id} className="space-y-3 px-5 py-4 sm:px-6">
                    <div className="flex flex-wrap items-center gap-3">
                      <FileText className="size-5 text-muted" />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium text-ink">{ev.file_name}</p>
                        <p className="text-xs text-muted">
                          {EVIDENCE_TYPE_LABELS[ev.evidence_type]} · uploaded {formatDate(ev.created_at)}
                          {ev.reviewed_at ? ` · reviewed ${formatDate(ev.reviewed_at)}` : ""}
                        </p>
                      </div>
                      <ReviewStatusBadge status={ev.review_status} />
                      {signed.get(ev.storage_path) ? (
                        <a href={signed.get(ev.storage_path) ?? undefined} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-[13px] font-medium text-amalfi hover:underline">
                          Open <ExternalLink className="size-3.5" />
                        </a>
                      ) : (
                        <span className="text-xs text-danger">File unavailable</span>
                      )}
                    </div>
                    {ev.description ? <p className="text-sm text-ink-soft">{ev.description}</p> : null}
                    <div className="flex flex-wrap gap-2">
                      {ev.review_status !== "reviewed" ? (
                        <ConfirmAction
                          action={reviewEvidence.bind(null, project.id, ev.id, "reviewed")}
                          label="Mark reviewed"
                          icon={<Check />}
                          variant="secondary"
                          title="Mark this evidence as reviewed?"
                          description="Confirm that you opened the file and it supports the creator's ownership or control of this project."
                          note={{ label: "Review note (visible to the creator)" }}
                          confirmLabel="Mark reviewed"
                        />
                      ) : null}
                      {ev.review_status !== "rejected" ? (
                        <ConfirmAction
                          action={reviewEvidence.bind(null, project.id, ev.id, "rejected")}
                          label="Not accepted"
                          icon={<X />}
                          variant="ghost"
                          title="Mark this evidence as not accepted?"
                          note={{ label: "Reason (visible to the creator)", minLength: 5 }}
                          confirmLabel="Mark not accepted"
                          confirmVariant="danger"
                        />
                      ) : null}
                      {ev.review_status !== "pending" ? (
                        <ConfirmAction
                          action={reviewEvidence.bind(null, project.id, ev.id, "pending")}
                          label="Reset"
                          icon={<RotateCcw />}
                          variant="ghost"
                          skipConfirm
                        />
                      ) : null}
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <CardBody>
                <p className="text-sm text-muted">No evidence uploaded.</p>
              </CardBody>
            )}
          </Card>

          <Card>
            <CardHeader title="Screenshots and demo" />
            <CardBody className="space-y-4">
              {mediaRows.filter((m) => m.media_type === "image").length ? (
                <ul className="grid grid-cols-2 gap-3 md:grid-cols-3">
                  {mediaRows
                    .filter((m) => m.media_type === "image")
                    .map((m, i) => (
                      <li key={m.id}>
                        <a href={publicMediaUrl(m.file_path) ?? "#"} target="_blank" rel="noopener noreferrer" className="relative block aspect-[16/10] overflow-hidden rounded-[10px] border border-line bg-mist">
                          <Image src={publicMediaUrl(m.file_path) ?? ""} alt={`Screenshot ${i + 1}`} fill sizes="240px" className="object-cover object-top" unoptimized={!process.env.NEXT_PUBLIC_SUPABASE_URL} />
                        </a>
                      </li>
                    ))}
                </ul>
              ) : (
                <p className="text-sm text-muted">No screenshots.</p>
              )}
              <p className="text-sm">
                <span className="text-muted">Demo URL: </span>
                {project.demo_url ? (
                  <a href={project.demo_url} target="_blank" rel="nofollow noopener noreferrer ugc" className="font-medium text-amalfi hover:underline">
                    {project.demo_url}
                  </a>
                ) : (
                  <span className="text-ink-soft">Not provided</span>
                )}
              </p>
              {video ? <video controls preload="metadata" src={publicMediaUrl(video.file_path) ?? undefined} className="w-full rounded-[12px] border border-line bg-ink" /> : null}
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="Listing content" />
            <CardBody className="space-y-6">
              <TextBlock value={project.description} />
              <DefinitionList
                items={[
                  { label: "Category", value: categoryLabel(project.category) },
                  { label: "Stage", value: stageLabel(project.project_stage) },
                  { label: "Website", value: project.website_url ?? "—" },
                  { label: "Tech stack", value: project.tech_stack.join(", ") || "—" },
                  { label: "Audience", value: project.target_audience ?? "—" },
                  { label: "Operator responsibilities", value: <TextBlock value={project.operating_tasks} /> },
                  { label: "Skills", value: project.required_skills.join(", ") || "—" },
                  { label: "Time commitment", value: project.time_commitment ?? "—" },
                  { label: "Handover support", value: <TextBlock value={project.handover_support} /> },
                  { label: "Operating costs", value: <TextBlock value={project.operating_costs} /> },
                ]}
              />
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="Performance figures" description="Only mark a figure as evidence reviewed if you have seen evidence for that specific figure." />
            {metricRows.length ? (
              <ul className="divide-y divide-line">
                {metricRows.map((m) => (
                  <li key={m.id} className="flex flex-wrap items-center gap-3 px-5 py-3.5 sm:px-6">
                    <span className="min-w-0 flex-1 text-sm">
                      <span className="text-muted">{METRIC_LABELS[m.metric]}: </span>
                      <span className="font-medium text-ink tabular-nums">
                        {MONEY_METRICS.includes(m.metric) ? formatMoney(m.value, m.currency ?? "USD") : formatNumber(m.value)}
                      </span>
                    </span>
                    <MetricEvidenceBadge status={m.evidence_status} />
                    <ConfirmAction
                      action={setMetricEvidence.bind(null, project.id, m.id, m.evidence_status === "evidence_reviewed" ? "creator_reported" : "evidence_reviewed")}
                      label={m.evidence_status === "evidence_reviewed" ? "Revert to creator reported" : "Mark evidence reviewed"}
                      variant="ghost"
                      title={m.evidence_status === "evidence_reviewed" ? "Revert this figure?" : "Mark this figure as evidence reviewed?"}
                      description="This label is shown publicly next to the figure."
                      confirmLabel="Confirm"
                    />
                  </li>
                ))}
              </ul>
            ) : (
              <CardBody>
                <p className="text-sm text-muted">No figures provided.</p>
              </CardBody>
            )}
          </Card>

          <Card>
            <CardHeader
              title="Lease terms"
              description={termsRow ? `${formatLeasePrice(termsRow).primary} · ${formatDurations(termsRow.available_durations, termsRow.allows_custom_duration)}` : undefined}
            />
            <CardBody>{termsRow ? <TermsDetails terms={termsRow} /> : <p className="text-sm text-muted">Not provided.</p>}</CardBody>
          </Card>
        </div>

        <div className="space-y-6">
          <Card>
            <CardHeader title="Creator" />
            <CardBody className="space-y-1 text-sm">
              <p className="font-medium text-ink">{creatorRow?.display_name || "—"}</p>
              {creatorRow?.headline ? <p className="text-muted">{creatorRow.headline}</p> : null}
              <p className="text-xs text-muted">Joined {formatDate(creatorRow?.created_at)}</p>
              {creatorRow?.suspended_at ? (
                <Notice tone="danger" className="mt-3">
                  Suspended {formatDate(creatorRow.suspended_at)}
                </Notice>
              ) : null}
              <Link href={`/admin/users?q=${encodeURIComponent(creatorRow?.display_name ?? "")}`} className="mt-2 inline-block text-[13px] font-medium text-amalfi hover:underline">
                Manage user
              </Link>
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="Reports" />
            {reports.length ? (
              <ul className="divide-y divide-line">
                {reports.map((r) => (
                  <li key={r.id} className="space-y-1 px-5 py-3 text-sm sm:px-6">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs text-muted">{formatDate(r.created_at)}</span>
                      <ReportStatusBadge status={r.status} />
                    </div>
                    <p className="line-clamp-3 text-ink-soft">{r.details}</p>
                  </li>
                ))}
              </ul>
            ) : (
              <CardBody>
                <p className="text-sm text-muted">No reports.</p>
              </CardBody>
            )}
          </Card>

          <Card>
            <CardHeader title="Moderation history" />
            {reviewRows.length ? (
              <ol className="space-y-3 px-5 py-4 sm:px-6">
                {reviewRows.map((r) => (
                  <li key={r.id} className="text-sm">
                    <p className="text-ink">{r.action.replace(/_/g, " ")}</p>
                    {r.note ? <p className="text-xs text-ink-soft">{r.note}</p> : null}
                    <p className="text-xs text-muted">{formatDateTime(r.created_at)}</p>
                  </li>
                ))}
              </ol>
            ) : (
              <CardBody>
                <p className="text-sm text-muted">No history yet.</p>
              </CardBody>
            )}
          </Card>
        </div>
      </div>
    </>
  );
}

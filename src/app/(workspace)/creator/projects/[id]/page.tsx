import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft, Eye, History, Inbox, Pause, Pencil, Play, Send, Trash2, Undo2 } from "lucide-react";
import { LinkButton } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { ConfirmAction } from "@/components/ui/confirm-action";
import { DefinitionList, PageHeader } from "@/components/ui/misc";
import { Notice } from "@/components/ui/notice";
import { ProjectStatusBadge, ReviewStatusBadge } from "@/components/ui/status-badge";
import { OwnershipReviewedBadge } from "@/components/project/review-badges";
import { deleteDraft, setVisibility } from "@/app/actions/creator";
import { requireUser } from "@/lib/auth/session";
import { formatDate, formatDateTime, formatDurations, formatLeasePrice } from "@/lib/format";
import { EVIDENCE_TYPE_LABELS, PRICING_MODEL_LABELS, categoryLabel, stageLabel } from "@/lib/labels";
import { listingRequirements } from "@/lib/listing-steps";
import { listReceivedApplications } from "@/lib/queries/dashboard";
import { getOwnedProject } from "@/lib/queries/projects";

export const metadata: Metadata = { title: "Manage listing" };

const REVIEW_ACTION_LABELS: Record<string, string> = {
  submitted: "Submitted for review",
  withdrawn: "Submission withdrawn",
  approved: "Approved and published",
  changes_requested: "Changes requested",
  rejected: "Not approved",
  paused: "Paused by moderation",
  unpaused: "Visible again (moderation)",
  archived: "Archived by moderation",
  creator_paused: "Paused by you",
  creator_resumed: "Resumed by you",
  unpublished: "Moved back to draft by you",
};

export default async function ManageProjectPage({ params, searchParams }: PageProps<"/creator/projects/[id]">) {
  const { id } = await params;
  const sp = await searchParams;
  const user = await requireUser(`/creator/projects/${id}`);
  const bundle = await getOwnedProject(id, user.id);
  if (!bundle) notFound();
  const { project, media, metrics, terms, evidence, reviews } = bundle;
  const applications = await listReceivedApplications(user.id, { projectId: project.id, status: "all" });
  const pendingApps = applications.filter((a) => a.status === "pending").length;
  const reqs = listingRequirements({ project, media, metrics, evidence, terms });
  const missing = reqs.filter((r) => !r.met);
  const lastNote = reviews.find((r) => (r.action === "changes_requested" || r.action === "rejected" || r.action === "paused") && r.note);
  const editable = project.status === "draft" || project.status === "changes_requested";

  const actions: React.ReactNode[] = [];
  if (editable) {
    actions.push(
      <LinkButton key="edit" href={`/creator/projects/${project.id}/edit`} variant="secondary" icon={<Pencil />}>
        Edit listing
      </LinkButton>,
      <LinkButton key="submit" href={`/creator/projects/${project.id}/edit?step=review`} icon={<Send />}>
        Review and submit
      </LinkButton>,
    );
  }
  if (project.status === "pending_review") {
    actions.push(
      <ConfirmAction
        key="withdraw"
        action={setVisibility.bind(null, project.id, "withdraw")}
        label="Withdraw submission"
        icon={<Undo2 />}
        size="md"
        title="Withdraw this submission?"
        description="The listing returns to draft so you can edit it. You will need to submit it again."
        confirmLabel="Withdraw"
      />,
    );
  }
  if (project.status === "published") {
    actions.push(
      <ConfirmAction
        key="pause"
        action={setVisibility.bind(null, project.id, "pause")}
        label="Pause listing"
        icon={<Pause />}
        size="md"
        title="Pause this listing?"
        description="It will be hidden from the marketplace and stop receiving applications. You can resume it at any time."
        confirmLabel="Pause listing"
      />,
    );
  }
  if (project.status === "paused" && !project.paused_by_admin) {
    actions.push(
      <ConfirmAction
        key="resume"
        action={setVisibility.bind(null, project.id, "resume")}
        label="Resume listing"
        icon={<Play />}
        size="md"
        variant="brand"
        skipConfirm
      />,
    );
  }
  if ((project.status === "published" || project.status === "paused") && !project.paused_by_admin) {
    actions.push(
      <ConfirmAction
        key="unpublish"
        action={setVisibility.bind(null, project.id, "unpublish")}
        label="Unpublish to edit"
        icon={<Pencil />}
        size="md"
        title="Unpublish and edit?"
        description="The listing will be removed from the marketplace and return to draft. After editing, it must be reviewed again before it is published. Existing lease records are not affected."
        confirmLabel="Unpublish"
      />,
    );
  }
  if (project.status === "draft" && !project.submitted_at) {
    actions.push(
      <ConfirmAction
        key="delete"
        action={deleteDraft.bind(null, project.id)}
        label="Delete draft"
        icon={<Trash2 />}
        variant="danger"
        size="md"
        title="Delete this draft?"
        description="The draft and its uploaded files will be permanently deleted. This cannot be undone."
        confirmLabel="Delete permanently"
      />,
    );
  }

  return (
    <>
      <Link href="/creator/projects" className="inline-flex items-center gap-1 text-sm text-muted hover:text-ink">
        <ChevronLeft className="size-4" /> Projects
      </Link>
      <PageHeader
        className="mt-3"
        title={project.title}
        description={project.tagline}
        actions={
          <>
            <ProjectStatusBadge status={project.status} />
            {project.ownership_evidence_reviewed && project.status === "published" ? <OwnershipReviewedBadge /> : null}
          </>
        }
      />

      {sp.submitted ? (
        <Notice tone="info" title="Submitted for review" className="mb-6">
          Thank you. A reviewer will check your listing and ownership evidence. You will receive a notification with the
          outcome.
        </Notice>
      ) : null}
      {project.status === "changes_requested" && lastNote ? (
        <Notice tone="warning" title="The reviewer asked for changes" className="mb-6">
          {lastNote.note}
        </Notice>
      ) : null}
      {project.status === "rejected" ? (
        <Notice tone="danger" title="This listing was not approved" className="mb-6">
          {lastNote?.note ?? "Contact the moderation team for details."}
        </Notice>
      ) : null}
      {project.status === "paused" && project.paused_by_admin ? (
        <Notice tone="warning" title="Paused by the moderation team" className="mb-6">
          {lastNote?.note ?? "This listing is hidden while the moderation team reviews it."}
        </Notice>
      ) : null}

      <div className="mb-8 flex flex-wrap gap-2">
        {actions}
        <LinkButton href={`/projects/${project.slug}`} variant="ghost" icon={<Eye />}>
          {project.status === "published" ? "View public page" : "Preview"}
        </LinkButton>
      </div>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="min-w-0 space-y-6">
          {editable && missing.length ? (
            <Card>
              <CardHeader title="Before you can submit" description="These items are required for review." />
              <CardBody>
                <ul className="space-y-2 text-sm">
                  {missing.map((m) => (
                    <li key={m.label} className="flex items-center justify-between gap-3">
                      <span className="text-ink-soft">{m.label}</span>
                      <Link href={`/creator/projects/${project.id}/edit?step=${m.step}`} className="text-[13px] font-medium text-amalfi hover:underline">
                        Add
                      </Link>
                    </li>
                  ))}
                </ul>
              </CardBody>
            </Card>
          ) : null}

          <Card>
            <CardHeader title="Listing summary" />
            <CardBody className="py-2">
              <DefinitionList
                items={[
                  { label: "Category", value: categoryLabel(project.category) },
                  { label: "Stage", value: stageLabel(project.project_stage) },
                  { label: "Pricing", value: terms ? `${PRICING_MODEL_LABELS[terms.pricing_model]} · ${formatLeasePrice(terms).primary}` : "Not set" },
                  { label: "Durations", value: terms ? formatDurations(terms.available_durations, terms.allows_custom_duration) : "Not set" },
                  { label: "Screenshots", value: `${media.filter((m) => m.media_type === "image").length}` },
                  { label: "Demo", value: project.demo_url || (media.some((m) => m.media_type === "video") ? "Video uploaded" : "Not provided") },
                  { label: "Performance figures", value: metrics.length ? `${metrics.length} creator reported` : "None provided" },
                  { label: "Last updated", value: formatDateTime(project.updated_at) },
                ]}
              />
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="Ownership evidence" description="Private. Visible only to you and reviewers." />
            {evidence.length ? (
              <ul className="divide-y divide-line">
                {evidence.map((ev) => (
                  <li key={ev.id} className="flex flex-wrap items-center gap-3 px-5 py-3 sm:px-6">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm text-ink">{ev.file_name}</p>
                      <p className="text-xs text-muted">{EVIDENCE_TYPE_LABELS[ev.evidence_type]}</p>
                    </div>
                    <ReviewStatusBadge status={ev.review_status} />
                  </li>
                ))}
              </ul>
            ) : (
              <CardBody>
                <p className="text-sm text-muted">No evidence uploaded yet.</p>
              </CardBody>
            )}
          </Card>
        </div>

        <div className="space-y-6">
          <Card>
            <CardHeader
              title="Applications"
              action={
                applications.length ? (
                  <LinkButton href={`/creator/applications?project=${project.id}`} variant="ghost" size="sm">
                    Review
                  </LinkButton>
                ) : null
              }
            />
            <CardBody className="flex items-center gap-3 text-sm">
              <Inbox className="size-4 text-muted" />
              {applications.length ? (
                <span className="text-ink-soft">
                  {applications.length} received · <span className="font-medium text-ink">{pendingApps} pending</span>
                </span>
              ) : (
                <span className="text-muted">No applications yet.</span>
              )}
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="History" />
            {reviews.length ? (
              <ol className="space-y-4 px-5 py-5 sm:px-6">
                {reviews.map((r) => (
                  <li key={r.id} className="flex gap-3">
                    <History className="mt-0.5 size-4 shrink-0 text-muted" />
                    <div className="min-w-0">
                      <p className="text-sm text-ink">{REVIEW_ACTION_LABELS[r.action] ?? r.action}</p>
                      {r.note ? <p className="mt-0.5 text-xs leading-relaxed text-ink-soft">{r.note}</p> : null}
                      <p className="mt-0.5 text-xs text-muted">{formatDateTime(r.created_at)}</p>
                    </div>
                  </li>
                ))}
              </ol>
            ) : (
              <CardBody>
                <p className="text-sm text-muted">Created {formatDate(project.created_at)}. Not yet submitted.</p>
              </CardBody>
            )}
          </Card>
        </div>
      </div>
    </>
  );
}

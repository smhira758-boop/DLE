import Link from "next/link";
import { Check, Handshake, X } from "lucide-react";
import { LinkButton } from "@/components/ui/button";
import { ConfirmAction } from "@/components/ui/confirm-action";
import { Avatar } from "@/components/ui/misc";
import { ApplicationStatusBadge } from "@/components/ui/status-badge";
import { acceptApplication, declineApplication } from "@/app/actions/creator";
import { withdrawApplication } from "@/app/actions/operator";
import { formatDate, formatDurationMonths } from "@/lib/format";
import type { ApplicationRow } from "@/lib/queries/dashboard";

function Detail({ label, value }: { label: string; value: string | null }) {
  if (!value?.trim()) return null;
  return (
    <div>
      <dt className="text-xs font-medium text-muted">{label}</dt>
      <dd className="prose-plain mt-1 text-sm text-ink-soft">{value}</dd>
    </div>
  );
}

export function ApplicationDetails({ app }: { app: ApplicationRow }) {
  const duration = formatDurationMonths(app.proposed_duration_months) ?? app.proposed_duration_note ?? "Not specified";
  return (
    <dl className="grid gap-5 md:grid-cols-2">
      <Detail label="Introduction" value={app.introduction} />
      <Detail label="Relevant experience" value={app.experience} />
      <Detail label="Operating plan" value={app.operating_plan} />
      <Detail label="Intended improvements" value={app.intended_improvements} />
      <Detail label="Message" value={app.message} />
      <div className="space-y-4">
        <Detail label="Available time" value={app.availability} />
        <Detail label="Preferred duration" value={app.proposed_duration_months ? duration + (app.proposed_duration_note ? ` · ${app.proposed_duration_note}` : "") : duration} />
      </div>
      {app.decision_note ? <Detail label="Decision note" value={app.decision_note} /> : null}
    </dl>
  );
}

/** Application as seen by the creator who received it. */
export function ReceivedApplicationCard({ app, leaseId }: { app: ApplicationRow; leaseId?: string | null }) {
  return (
    <article className="rounded-[var(--radius-card)] border border-line bg-surface shadow-[var(--shadow-card)]">
      <header className="flex flex-wrap items-start gap-4 border-b border-line px-5 py-4 sm:px-6">
        <Avatar name={app.operator?.display_name} id={app.operator?.id} size="lg" />
        <div className="min-w-0 flex-1">
          <h3 className="font-semibold text-ink">{app.operator?.display_name || "Operator"}</h3>
          {app.operator?.headline ? <p className="text-sm text-muted">{app.operator.headline}</p> : null}
          <p className="mt-1 text-xs text-muted">
            For{" "}
            <Link href={`/creator/projects/${app.project_id}`} className="font-medium text-ink-soft hover:text-amalfi">
              {app.project?.title}
            </Link>{" "}
            · Applied {formatDate(app.created_at)}
          </p>
        </div>
        <ApplicationStatusBadge status={app.status} />
      </header>
      <details className="group" open={app.status === "pending"}>
        <summary className="flex cursor-pointer list-none items-center justify-between px-5 py-3 text-sm font-medium text-amalfi sm:px-6 [&::-webkit-details-marker]:hidden">
          <span className="group-open:hidden">Show application</span>
          <span className="hidden group-open:inline">Hide application</span>
        </summary>
        <div className="px-5 pb-5 sm:px-6">
          <ApplicationDetails app={app} />
          {app.operator?.bio ? (
            <div className="mt-5 rounded-[12px] bg-mist/70 p-4">
              <p className="text-xs font-medium text-muted">Operator profile</p>
              <p className="mt-1 text-sm leading-relaxed text-ink-soft">{app.operator.bio}</p>
              <p className="mt-2 text-xs text-muted">Member since {formatDate(app.operator.created_at)}</p>
            </div>
          ) : null}
        </div>
      </details>
      {app.status === "pending" ? (
        <footer className="flex flex-wrap items-center gap-2 border-t border-line px-5 py-4 sm:px-6">
          <ConfirmAction
            action={acceptApplication.bind(null, app.id)}
            label="Accept application"
            icon={<Check />}
            variant="brand"
            size="md"
            title={`Accept ${app.operator?.display_name || "this operator"}?`}
            description="A lease coordination record will be created for you both, with the listing's terms as a starting point. Unless the listing allows several operators, other applications stay pending until you decline them. This does not create a legally executed lease."
            confirmLabel="Accept and open workspace"
          />
          <ConfirmAction
            action={declineApplication.bind(null, app.id)}
            label="Decline"
            icon={<X />}
            size="md"
            variant="secondary"
            confirmVariant="danger"
            title="Decline this application?"
            description="The operator will be notified that the application was not accepted."
            note={{ label: "Note to the operator", placeholder: "Optional: a short, respectful explanation." }}
            confirmLabel="Decline application"
          />
        </footer>
      ) : app.status === "accepted" && leaseId ? (
        <footer className="border-t border-line px-5 py-4 sm:px-6">
          <LinkButton href={`/leases/${leaseId}`} variant="secondary" icon={<Handshake />}>
            Open lease workspace
          </LinkButton>
        </footer>
      ) : null}
    </article>
  );
}

/** Application as seen by the operator who sent it. */
export function SentApplicationCard({ app, leaseId }: { app: ApplicationRow; leaseId?: string | null }) {
  return (
    <article className="rounded-[var(--radius-card)] border border-line bg-surface shadow-[var(--shadow-card)]">
      <header className="flex flex-wrap items-start justify-between gap-3 border-b border-line px-5 py-4 sm:px-6">
        <div className="min-w-0">
          <h3 className="font-semibold text-ink">
            {app.project ? (
              <Link href={`/projects/${app.project.slug}`} className="hover:text-amalfi">
                {app.project.title}
              </Link>
            ) : (
              "Project"
            )}
          </h3>
          <p className="mt-0.5 text-xs text-muted">
            Creator: {app.creator?.display_name || "—"} · Submitted {formatDate(app.created_at)}
            {app.decided_at ? ` · Updated ${formatDate(app.decided_at)}` : ""}
          </p>
        </div>
        <ApplicationStatusBadge status={app.status} />
      </header>
      <details className="group">
        <summary className="flex cursor-pointer list-none items-center px-5 py-3 text-sm font-medium text-amalfi sm:px-6 [&::-webkit-details-marker]:hidden">
          <span className="group-open:hidden">Show details</span>
          <span className="hidden group-open:inline">Hide details</span>
        </summary>
        <div className="px-5 pb-5 sm:px-6">
          <ApplicationDetails app={app} />
        </div>
      </details>
      {app.status === "pending" || (app.status === "accepted" && leaseId) ? (
        <footer className="flex flex-wrap gap-2 border-t border-line px-5 py-4 sm:px-6">
          {app.status === "accepted" && leaseId ? (
            <LinkButton href={`/leases/${leaseId}`} variant="brand" icon={<Handshake />}>
              Open lease workspace
            </LinkButton>
          ) : null}
          {app.status === "pending" ? (
            <ConfirmAction
              action={withdrawApplication.bind(null, app.id)}
              label="Withdraw application"
              size="md"
              title="Withdraw this application?"
              description="The creator will no longer see it as pending. You can apply again later."
              confirmLabel="Withdraw"
              confirmVariant="danger"
            />
          ) : null}
        </footer>
      ) : null}
    </article>
  );
}

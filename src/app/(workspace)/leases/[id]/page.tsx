import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  Ban,
  CheckCircle2,
  ChevronLeft,
  CircleCheck,
  Clock,
  Flag,
  KeyRound,
  Play,
  ScrollText,
  ShieldAlert,
} from "lucide-react";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { ConfirmAction } from "@/components/ui/confirm-action";
import { Avatar } from "@/components/ui/misc";
import { Notice } from "@/components/ui/notice";
import { LeaseStatusBadge } from "@/components/ui/status-badge";
import {
  AcknowledgeButton,
  AddChecklistItem,
  ChecklistItem,
  DatesForm,
  NoteForm,
  TermsEditToggle,
} from "@/components/lease/lease-forms";
import { updateLeaseStatus } from "@/app/actions/lease";
import { requireUser } from "@/lib/auth/session";
import { formatDate, formatDateTime, formatDurationMonths, formatLeasePrice } from "@/lib/format";
import { INTERVAL_OPTIONS, PRICING_MODEL_LABELS, TERM_FIELD_LABELS } from "@/lib/labels";
import { getLeaseWorkspace } from "@/lib/queries/lease";
import type { LeaseStatus, TermsSnapshot } from "@/types/domain";

export const metadata: Metadata = { title: "Lease workspace", robots: { index: false } };

const EVENT_ICONS: Record<string, typeof Clock> = {
  application_accepted: CircleCheck,
  lease_created: ScrollText,
  terms_updated: ScrollText,
  terms_acknowledged: CheckCircle2,
  terms_fully_acknowledged: CheckCircle2,
  handover_started: KeyRound,
  handover_completed: CircleCheck,
  handover_checklist_completed: CircleCheck,
  status_updated: Flag,
};

const TERM_ORDER = [
  "responsibilities",
  "allowed_activities",
  "included_expenses",
  "excluded_expenses",
  "included_services",
  "support_arrangements",
  "handover_expectations",
  "renewal_conditions",
  "termination_conditions",
  "other_conditions",
  "revenue_definition",
] as const;

function priceOf(t: TermsSnapshot) {
  if (!t.pricing_model) return "Not set";
  return formatLeasePrice({
    pricing_model: t.pricing_model,
    amount: (t.amount as number | null) ?? null,
    currency: t.currency ?? "USD",
    payment_interval: t.payment_interval ?? null,
    revenue_share_percent: (t.revenue_share_percent as number | null) ?? null,
  });
}

export default async function LeaseWorkspacePage({ params, searchParams }: PageProps<"/leases/[id]">) {
  const { id } = await params;
  const sp = await searchParams;
  const user = await requireUser(`/leases/${id}`);
  const ws = await getLeaseWorkspace(id, user.id, user.isAdmin);
  if (!ws) notFound();

  const { lease, project, creator, operator, current, agreements, items, events, role } = ws;
  const closed = ["completed", "terminated", "cancelled"].includes(lease.status);
  const canAct = role !== "admin" && !closed;
  const terms = current?.terms_snapshot ?? {};
  const price = priceOf(terms);
  const acknowledged = current?.agreement_status === "acknowledged";
  const myAck = role === "creator" ? current?.creator_acknowledged_at : role === "operator" ? current?.operator_acknowledged_at : null;
  const doneCount = items.filter((i) => i.completed_at).length;
  const nameOf = (uid: string | null) => (uid === lease.creator_id ? creator?.display_name : uid === lease.operator_id ? operator?.display_name : null) ?? null;
  const duration = formatDurationMonths(terms.duration_months ?? lease.duration_months) ?? terms.duration_note ?? lease.duration_note ?? "To be agreed";

  const transitions: Array<{ to: LeaseStatus; label: string; title: string; description: string; tone: "brand" | "secondary" | "danger"; needsAck?: boolean; icon: React.ReactNode }> = [];
  if (lease.status === "coordinating") {
    transitions.push(
      { to: "handover", label: "Start handover", title: "Start the handover?", description: "Both parties have acknowledged the current terms record. Starting the handover is recorded on the timeline.", tone: "brand", needsAck: true, icon: <Play /> },
      { to: "cancelled", label: "Cancel lease record", title: "Cancel this lease record?", description: "The record will be closed and kept for reference. The project can then accept another operator.", tone: "danger", icon: <Ban /> },
    );
  } else if (lease.status === "handover") {
    transitions.push(
      { to: "active", label: "Mark handover complete", title: "Mark the handover complete?", description: "The lease record becomes active and the start date is set to today if it is empty.", tone: "brand", needsAck: true, icon: <CircleCheck /> },
      { to: "cancelled", label: "Cancel lease record", title: "Cancel this lease record?", description: "The record will be closed and kept for reference.", tone: "danger", icon: <Ban /> },
    );
  } else if (lease.status === "active") {
    transitions.push(
      { to: "completed", label: "Mark lease completed", title: "Mark the lease as completed?", description: "Use this when the agreed term has ended as planned. Renewal or a separate sale can be negotiated outside this record.", tone: "secondary", icon: <CircleCheck /> },
      { to: "terminated", label: "Record early termination", title: "Record an early termination?", description: "Use this when the lease ended before the agreed term. Add a short note explaining why.", tone: "danger", icon: <Ban /> },
    );
  }

  return (
    <div className="container-page py-8 lg:py-10">
      <Link href={role === "creator" || role === "operator" ? "/dashboard/leases" : "/admin"} className="inline-flex items-center gap-1 text-sm text-muted hover:text-ink">
        <ChevronLeft className="size-4" /> Lease records
      </Link>

      <header className="mt-4 flex flex-wrap items-end justify-between gap-6 border-b border-line pb-8">
        <div className="min-w-0">
          <p className="eyebrow">Lease workspace</p>
          <h1 className="mt-2 text-[30px] leading-tight font-semibold tracking-tight text-ink sm:text-[32px]">
            {project?.title ?? terms.project_title ?? "Lease record"}
          </h1>
          <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-3 text-sm">
            {[
              { label: "Creator", person: creator, me: role === "creator" },
              { label: "Operator", person: operator, me: role === "operator" },
            ].map((p) => (
              <div key={p.label} className="flex items-center gap-2.5">
                <Avatar name={p.person?.display_name} id={p.person?.id} size="sm" />
                <span>
                  <span className="text-muted">{p.label}: </span>
                  <span className="font-medium text-ink">{p.person?.display_name || "—"}</span>
                  {p.me ? <span className="ml-1.5 rounded-full bg-mist px-2 py-0.5 text-[13px] text-ink-soft">You</span> : null}
                </span>
              </div>
            ))}
          </div>
        </div>
        <div className="flex items-center gap-3">
          <LeaseStatusBadge status={lease.status} />
          {project ? (
            <Link href={`/projects/${project.slug}`} className="text-sm font-medium text-amalfi hover:underline">
              View listing
            </Link>
          ) : null}
        </div>
      </header>

      {sp.created ? (
        <Notice tone="info" className="mt-6" title="Lease coordination record created">
          The operator has been notified. Start by reviewing the terms record below, propose any changes, and acknowledge it
          when you both agree.
        </Notice>
      ) : null}

      <Notice tone="warm" className="mt-6" title="A coordination and record-keeping tool">
        This workspace records what you discuss and acknowledge. It does not collect or hold payments, provide escrow, or
        create a legally executed contract. Acknowledging terms here is not an electronic signature. Put your arrangement in
        a written agreement suitable for your jurisdiction, and arrange payments directly between you.
      </Notice>

      <div className="mt-8 grid gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
        <div className="min-w-0 space-y-6">
          {/* Summary */}
          <Card>
            <CardHeader title="Lease summary" />
            <CardBody>
              <dl className="grid gap-px overflow-hidden rounded-[12px] border border-line bg-line sm:grid-cols-3">
                {[
                  ["Proposed rent", typeof price === "string" ? price : price.primary + (price.secondary ? ` ${price.secondary}` : "")],
                  ["Pricing model", terms.pricing_model ? PRICING_MODEL_LABELS[terms.pricing_model] : "—"],
                  ["Payment interval", terms.payment_interval ? INTERVAL_OPTIONS[terms.payment_interval] : "—"],
                  ["Duration", duration],
                  ["Intended start", formatDate(lease.start_date)],
                  ["Intended end", formatDate(lease.end_date)],
                ].map(([k, v]) => (
                  <div key={k} className="bg-surface px-4 py-3.5">
                    <dt className="text-xs text-muted">{k}</dt>
                    <dd className="mt-1 text-sm font-medium text-ink tabular-nums">{v}</dd>
                  </div>
                ))}
              </dl>
              {transitions.length && canAct ? (
                <div className="mt-5 flex flex-wrap items-center gap-2">
                  {transitions.map((t) => (
                    <ConfirmAction
                      key={t.to}
                      action={updateLeaseStatus.bind(null, lease.id, t.to)}
                      label={t.label}
                      icon={t.icon}
                      size="md"
                      variant={t.tone}
                      confirmVariant={t.tone === "danger" ? "danger" : "brand"}
                      title={t.title}
                      description={t.description}
                      note={{ label: "Note for the timeline", minLength: t.to === "terminated" ? 5 : undefined }}
                      confirmLabel={t.label}
                      disabled={t.needsAck && !acknowledged}
                    />
                  ))}
                  {!acknowledged && lease.status !== "active" ? (
                    <span className="text-xs text-muted">Both parties must acknowledge the current terms before handover can start or finish.</span>
                  ) : null}
                </div>
              ) : null}
            </CardBody>
          </Card>

          {/* Terms record */}
          <Card>
            <CardHeader
              title={`Terms record${current ? ` · version ${current.version}` : ""}`}
              description="A snapshot of what you have agreed. Later edits to the listing do not change it."
              action={canAct && current ? <TermsEditToggle leaseId={lease.id} terms={terms} /> : null}
            />
            <CardBody className="space-y-6">
              {current ? (
                <div className="flex flex-wrap items-center gap-2">
                  {[
                    { label: "Creator", at: current.creator_acknowledged_at },
                    { label: "Operator", at: current.operator_acknowledged_at },
                  ].map((a) => (
                    <span
                      key={a.label}
                      className={
                        a.at
                          ? "inline-flex items-center gap-1.5 rounded-full bg-success-soft px-3 py-1 text-xs font-medium text-success"
                          : "inline-flex items-center gap-1.5 rounded-full bg-mist px-3 py-1 text-xs font-medium text-ink-soft"
                      }
                    >
                      {a.at ? <CheckCircle2 className="size-3.5" /> : <Clock className="size-3.5" />}
                      {a.label} {a.at ? `acknowledged ${formatDate(a.at)}` : "has not acknowledged"}
                    </span>
                  ))}
                  {canAct && !myAck ? <AcknowledgeButton leaseId={lease.id} version={current.version} /> : null}
                </div>
              ) : null}
              <dl className="divide-y divide-line rounded-[12px] border border-line">
                {TERM_ORDER.map((key) => {
                  const value = terms[key] as string | null | undefined;
                  return (
                    <div key={key} className="grid gap-1 px-4 py-3.5 sm:grid-cols-[220px_1fr] sm:gap-6">
                      <dt className="text-[13px] text-muted">{TERM_FIELD_LABELS[key]}</dt>
                      <dd className={value?.trim() ? "prose-plain text-sm text-ink" : "text-sm text-muted italic"}>
                        {value?.trim() || "Not yet recorded"}
                      </dd>
                    </div>
                  );
                })}
              </dl>
              {agreements.length > 1 ? (
                <details className="group">
                  <summary className="cursor-pointer text-sm font-medium text-amalfi">Version history ({agreements.length} versions)</summary>
                  <ol className="mt-3 space-y-2 text-sm">
                    {agreements.map((a) => (
                      <li key={a.id} className="flex flex-wrap items-center justify-between gap-2 rounded-[10px] bg-mist/60 px-3 py-2">
                        <span className="text-ink">
                          Version {a.version} · {a.agreement_status === "superseded" ? "Superseded" : a.agreement_status === "acknowledged" ? "Acknowledged by both" : "Awaiting acknowledgement"}
                        </span>
                        <span className="text-xs text-muted">
                          {formatDateTime(a.created_at)}
                          {a.created_by ? ` · ${nameOf(a.created_by) ?? "Administrator"}` : ""}
                        </span>
                      </li>
                    ))}
                  </ol>
                </details>
              ) : null}
            </CardBody>
          </Card>

          {/* Handover */}
          <Card>
            <CardHeader
              title="Handover checklist"
              description={`${doneCount} of ${items.length} complete`}
              action={canAct ? <AddChecklistItem leaseId={lease.id} /> : null}
            />
            <div className="px-5 pt-4 sm:px-6">
              <div className="h-1.5 overflow-hidden rounded-full bg-mist" aria-hidden>
                <div className="h-full rounded-full bg-amalfi transition-[width]" style={{ width: `${items.length ? (doneCount / items.length) * 100 : 0}%` }} />
              </div>
              <Notice tone="danger" className="mt-4" title="Never share passwords, API keys or recovery codes here">
                Transfer access with each provider&apos;s own tools, such as team or collaborator invitations, role-based access
                or a password manager&apos;s secure sharing. Record only what was transferred and when.
              </Notice>
            </div>
            <ul className="mt-2 divide-y divide-line">
              {items.map((item) => (
                <ChecklistItem key={item.id} leaseId={lease.id} item={{ ...item, completed_by_name: nameOf(item.completed_by) }} disabled={!canAct} />
              ))}
            </ul>
          </Card>
        </div>

        {/* Right column */}
        <div className="space-y-6 xl:sticky xl:top-24 xl:self-start">
          <Card>
            <CardHeader title="Intended dates" />
            <CardBody>
              <DatesForm
                leaseId={lease.id}
                start={lease.start_date}
                end={lease.end_date}
                durationMonths={Number(terms.duration_months ?? lease.duration_months) || null}
                disabled={!canAct}
              />
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="Activity" description="Every change, with who made it and when." />
            <CardBody className="space-y-6">
              {role !== "admin" ? <NoteForm leaseId={lease.id} /> : null}
              <ol className="relative space-y-5 before:absolute before:top-2 before:bottom-2 before:left-[11px] before:w-px before:bg-line">
                {events.map((e) => {
                  const Icon = EVENT_ICONS[e.event_type] ?? (e.event_type === "note_added" ? ScrollText : Clock);
                  return (
                    <li key={e.id} className="relative flex gap-3">
                      <span className="relative z-10 flex size-6 shrink-0 items-center justify-center rounded-full border border-line bg-surface text-muted">
                        <Icon className="size-3.5" />
                      </span>
                      <div className="min-w-0 pt-0.5">
                        <p className={e.event_type === "note_added" ? "prose-plain rounded-[10px] bg-mist/70 px-3 py-2 text-sm text-ink" : "text-sm text-ink"}>
                          {e.description}
                        </p>
                        <p className="mt-1 text-xs text-muted">
                          {e.actor_name ?? "System"} · {formatDateTime(e.created_at)}
                        </p>
                      </div>
                    </li>
                  );
                })}
              </ol>
            </CardBody>
          </Card>

          <div className="flex gap-2 px-1 text-xs leading-relaxed text-muted">
            <ShieldAlert className="mt-0.5 size-3.5 shrink-0" />
            <p>Only the creator, the operator and the moderation team can see this workspace.</p>
          </div>
        </div>
      </div>
    </div>
  );
}

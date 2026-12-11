import type { Metadata } from "next";
import { CreditCard } from "lucide-react";
import { PlanGrantForm } from "@/components/admin/plan-grant-form";
import { StatusTabs } from "@/components/dashboard/status-tabs";
import { ConfirmAction } from "@/components/ui/confirm-action";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/field";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/misc";
import { adminClosePlanRequest } from "@/app/actions/plans";
import { requireAdmin } from "@/lib/auth/session";
import { formatDate, formatDateTime } from "@/lib/format";
import { PLAN_META, PRO_SEAT_LIMIT, effectivePlan, isPlan } from "@/lib/plans";
import { listPlanRequests, searchMembersForPlans, type AdminPlanMember } from "@/lib/queries/admin";
import { getProSeatsLeft } from "@/lib/queries/plan";

export const metadata: Metadata = { title: "Plans" };

function MemberLine({ member }: { member: AdminPlanMember }) {
  const plan = effectivePlan(member);
  const lapsed = plan === "free" && isPlan(member.plan) && member.plan !== "free";
  return (
    <div className="min-w-0">
      <p className="truncate text-sm font-semibold text-ink">
        {member.display_name} <span className="font-normal text-muted">@{member.handle}</span>
      </p>
      <p className="mt-0.5 truncate text-[13px] text-muted">
        {member.email ?? "No email"} · Current plan: {PLAN_META[plan].name}
        {plan !== "free" && member.current_period_end ? ` until ${formatDate(member.current_period_end)}` : ""}
        {lapsed && isPlan(member.plan) ? ` (${PLAN_META[member.plan].name} lapsed)` : ""}
      </p>
    </div>
  );
}

export default async function AdminPlansPage({ searchParams }: PageProps<"/admin/plans">) {
  await requireAdmin();
  const sp = await searchParams;
  const tab = sp.status === "done" ? "done" : "open";
  const q = typeof sp.q === "string" ? sp.q : "";
  const [requests, members, seatsLeft] = await Promise.all([listPlanRequests(tab), searchMembersForPlans(q), getProSeatsLeft()]);

  return (
    <>
      <PageHeader
        title="Plans"
        description={`Grant plans by hand until online payment is live. Every change is written to the audit log. Pro seats left: ${seatsLeft ?? "unknown"} of ${PRO_SEAT_LIMIT}.`}
      />

      <section aria-labelledby="requests-heading" className="space-y-4">
        <h2 id="requests-heading" className="text-lg font-semibold text-ink">
          Requests
        </h2>
        <StatusTabs
          label="Request status"
          active={tab}
          hrefFor={(s) => `/admin/plans?status=${s}`}
          tabs={[
            { value: "open", label: "Open" },
            { value: "done", label: "Done" },
          ]}
        />
        {requests.length ? (
          <ul className="space-y-3">
            {requests.map((r) => (
              <li key={r.id} className="space-y-4 rounded-[var(--radius-card)] border border-line bg-surface p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  {r.member ? <MemberLine member={r.member} /> : <p className="text-sm text-muted">Deleted account</p>}
                  <p className="text-[13px] text-muted">
                    Wants <span className="font-medium text-ink">{PLAN_META[r.plan].name}</span> · {formatDateTime(r.created_at)}
                  </p>
                </div>
                {r.message ? <p className="rounded-[10px] bg-mist px-3 py-2 text-sm text-ink-soft">{r.message}</p> : null}
                {r.status === "open" && r.member ? (
                  <div className="flex flex-wrap items-end justify-between gap-3 border-t border-line pt-4">
                    <PlanGrantForm userId={r.member.id} defaultPlan={r.plan} />
                    <ConfirmAction
                      action={adminClosePlanRequest.bind(null, r.id)}
                      label="Close without granting"
                      variant="ghost"
                      title="Close this request?"
                      description="The member's plan does not change."
                      confirmLabel="Close request"
                    />
                  </div>
                ) : null}
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState icon={<CreditCard />} title={tab === "open" ? "No open requests" : "No closed requests yet"} />
        )}
      </section>

      <section aria-labelledby="grant-heading" className="mt-10 space-y-4">
        <h2 id="grant-heading" className="text-lg font-semibold text-ink">
          Grant a plan to any member
        </h2>
        <form className="flex max-w-md gap-2" action="/admin/plans" method="get">
          <input type="hidden" name="status" value={tab} />
          <label htmlFor="member-search" className="sr-only">
            Handle or display name
          </label>
          <Input id="member-search" name="q" defaultValue={q} placeholder="Handle or display name" />
          <Button type="submit" variant="secondary">
            Search
          </Button>
        </form>
        {q ? (
          members.length ? (
            <ul className="space-y-3">
              {members.map((m) => (
                <li key={m.id} className="space-y-4 rounded-[var(--radius-card)] border border-line bg-surface p-4">
                  <MemberLine member={m} />
                  <PlanGrantForm userId={m.id} />
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted">No members match “{q}”.</p>
          )
        ) : null}
      </section>
    </>
  );
}

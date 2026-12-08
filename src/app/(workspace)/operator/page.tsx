import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight, Compass, Send } from "lucide-react";
import { LinkButton } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader, Stat } from "@/components/ui/misc";
import { ApplicationStatusBadge, LeaseStatusBadge } from "@/components/ui/status-badge";
import { requireUser } from "@/lib/auth/session";
import { formatDate } from "@/lib/format";
import { OPEN_LEASE_STATUSES } from "@/lib/labels";
import { getOperatorOverview, listLeases, listOperatorApplications } from "@/lib/queries/dashboard";

export const metadata: Metadata = { title: "Operator workspace" };

export default async function OperatorOverviewPage() {
  const user = await requireUser("/operator");
  const [stats, applications, leases] = await Promise.all([
    getOperatorOverview(user.id),
    listOperatorApplications(user.id),
    listLeases(user.id, "operator"),
  ]);
  const firstName = user.profile?.display_name?.split(" ")[0];
  const openLeases = leases.filter((l) => OPEN_LEASE_STATUSES.includes(l.status));

  return (
    <>
      <PageHeader
        eyebrow="Operator workspace"
        title={firstName ? `Welcome back, ${firstName}` : "Welcome back"}
        description="Your shortlist, applications and the projects you are coordinating."
        actions={
          <LinkButton href="/marketplace" icon={<Compass />}>
            Explore projects
          </LinkButton>
        }
      />
      <dl className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <Stat label="Saved projects" value={stats.saved} href="/operator/saved" />
        <Stat label="Pending applications" value={stats.pending} href="/operator/applications?status=pending" />
        <Stat label="Accepted applications" value={stats.accepted} href="/operator/applications?status=accepted" />
        <Stat label="Open lease records" value={stats.activeLeases} href="/operator/leases" />
      </dl>

      {applications.length === 0 && leases.length === 0 ? (
        <EmptyState
          className="mt-8"
          icon={<Send />}
          title="Find your first project"
          description="Browse the marketplace, save projects that interest you and apply with your operating plan."
          action={<LinkButton href="/marketplace">Explore projects</LinkButton>}
        />
      ) : (
        <div className="mt-8 grid gap-6 xl:grid-cols-2">
          <Card>
            <CardHeader
              title="Recent applications"
              action={
                <LinkButton href="/operator/applications" variant="ghost" size="sm">
                  View all
                </LinkButton>
              }
            />
            {applications.length ? (
              <ul className="divide-y divide-line">
                {applications.slice(0, 5).map((a) => (
                  <li key={a.id} className="flex items-center justify-between gap-4 px-5 py-3.5 sm:px-6">
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-medium text-ink">{a.project?.title ?? "Project"}</span>
                      <span className="block text-xs text-muted">Submitted {formatDate(a.created_at)}</span>
                    </span>
                    <ApplicationStatusBadge status={a.status} />
                  </li>
                ))}
              </ul>
            ) : (
              <p className="px-6 py-8 text-sm text-muted">No applications yet.</p>
            )}
          </Card>
          <Card>
            <CardHeader
              title="Open lease records"
              action={
                <LinkButton href="/operator/leases" variant="ghost" size="sm">
                  View all
                </LinkButton>
              }
            />
            {openLeases.length ? (
              <ul className="divide-y divide-line">
                {openLeases.slice(0, 5).map((l) => (
                  <li key={l.id}>
                    <Link href={`/leases/${l.id}`} className="flex items-center justify-between gap-4 px-5 py-3.5 hover:bg-mist/40 sm:px-6">
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-medium text-ink">{l.project?.title ?? "Project"}</span>
                        <span className="block text-xs text-muted">With {l.creator?.display_name || "creator"}</span>
                      </span>
                      <span className="flex items-center gap-2">
                        <LeaseStatusBadge status={l.status} />
                        <ArrowUpRight className="size-4 text-muted" />
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="px-6 py-8 text-sm text-muted">No open lease records.</p>
            )}
          </Card>
        </div>
      )}
    </>
  );
}

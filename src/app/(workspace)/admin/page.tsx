import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight, FileWarning, ListChecks } from "lucide-react";
import { LinkButton } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { PageHeader, Stat } from "@/components/ui/misc";
import { ReportStatusBadge } from "@/components/ui/status-badge";
import { requireAdmin } from "@/lib/auth/session";
import { formatDate } from "@/lib/format";
import { REPORT_REASON_LABELS } from "@/lib/labels";
import { getAdminOverview, listProjectsForAdmin, listReports } from "@/lib/queries/admin";

export const metadata: Metadata = { title: "Administration" };

export default async function AdminOverviewPage() {
  await requireAdmin();
  const [stats, queue, reports] = await Promise.all([getAdminOverview(), listProjectsForAdmin("pending_review", 6), listReports("active")]);

  return (
    <>
      <PageHeader eyebrow="Administration" title="Platform overview" description="Live counts from the database." />
      <dl className="grid grid-cols-2 gap-3 md:grid-cols-3">
        <Stat label="Total users" value={stats.users} href="/admin/users" />
        <Stat label="Pending listings" value={stats.pending} href="/admin/projects" />
        <Stat label="Published projects" value={stats.published} href="/admin/projects?status=published" />
        <Stat label="Applications" value={stats.applications} />
        <Stat label="Open reports" value={stats.openReports} href="/admin/reports" />
        <Stat label="Open lease records" value={stats.activeLeases} />
      </dl>

      <div className="mt-8 grid gap-6 xl:grid-cols-2">
        <Card>
          <CardHeader title="Review queue" description="Oldest submissions first." action={<LinkButton href="/admin/projects" variant="ghost" size="sm">Open queue</LinkButton>} />
          {queue.length ? (
            <ul className="divide-y divide-line">
              {queue.map((p) => (
                <li key={p.id}>
                  <Link href={`/admin/projects/${p.id}`} className="flex items-center justify-between gap-4 px-5 py-3.5 hover:bg-mist/40 sm:px-6">
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-medium text-ink">{p.title}</span>
                      <span className="block text-xs text-muted">
                        {p.creator?.display_name || "Creator"} · submitted {formatDate(p.submitted_at)}
                        {p.creator_is_pro ? " · Pro, priority review" : ""}
                      </span>
                    </span>
                    <ArrowUpRight className="size-4 shrink-0 text-muted" />
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="flex items-center gap-2 px-6 py-8 text-sm text-muted">
              <ListChecks className="size-4" /> No listings waiting for review.
            </p>
          )}
        </Card>
        <Card>
          <CardHeader title="Open reports" action={<LinkButton href="/admin/reports" variant="ghost" size="sm">All reports</LinkButton>} />
          {reports.length ? (
            <ul className="divide-y divide-line">
              {reports.slice(0, 6).map((r) => (
                <li key={r.id} className="flex items-center justify-between gap-4 px-5 py-3.5 sm:px-6">
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-medium text-ink">{r.project?.title ?? "Listing"}</span>
                    <span className="block text-xs text-muted">
                      {REPORT_REASON_LABELS[r.reason]} · {formatDate(r.created_at)}
                    </span>
                  </span>
                  <ReportStatusBadge status={r.status} />
                </li>
              ))}
            </ul>
          ) : (
            <p className="flex items-center gap-2 px-6 py-8 text-sm text-muted">
              <FileWarning className="size-4" /> No open reports.
            </p>
          )}
        </Card>
      </div>
    </>
  );
}

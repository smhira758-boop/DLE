import type { Metadata } from "next";
import Link from "next/link";
import { FileWarning } from "lucide-react";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/misc";
import { ProjectStatusBadge, ReportStatusBadge } from "@/components/ui/status-badge";
import { ReportForm } from "@/components/admin/report-form";
import { StatusTabs } from "@/components/dashboard/status-tabs";
import { requireAdmin } from "@/lib/auth/session";
import { formatDateTime } from "@/lib/format";
import { REPORT_REASON_LABELS } from "@/lib/labels";
import { listReports } from "@/lib/queries/admin";
import type { ReportStatus } from "@/types/domain";

export const metadata: Metadata = { title: "Reports" };

const TABS = ["active", "resolved", "dismissed", "all"] as const;

export default async function AdminReportsPage({ searchParams }: PageProps<"/admin/reports">) {
  await requireAdmin();
  const sp = await searchParams;
  const status = (TABS as readonly string[]).includes(String(sp.status)) ? (sp.status as (typeof TABS)[number]) : "active";
  const reports = await listReports(status as ReportStatus | "active" | "all");

  return (
    <>
      <PageHeader title="Reports" description="Listings reported by members. Reporter identities are never shown to creators." />
      <StatusTabs
        label="Report status"
        active={status}
        hrefFor={(s) => `/admin/reports?status=${s}`}
        tabs={[
          { value: "active", label: "Open and reviewing" },
          { value: "resolved", label: "Resolved" },
          { value: "dismissed", label: "Dismissed" },
          { value: "all", label: "All" },
        ]}
      />
      {reports.length ? (
        <ul className="space-y-4">
          {reports.map((r) => (
            <li key={r.id} className="rounded-[var(--radius-card)] border border-line bg-surface p-5 shadow-[var(--shadow-card)] sm:p-6">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-ink">
                    {r.project ? (
                      <Link href={`/admin/projects/${r.project.id}`} className="hover:text-amalfi">
                        {r.project.title}
                      </Link>
                    ) : (
                      "Deleted listing"
                    )}
                  </p>
                  <p className="mt-0.5 text-xs text-muted">
                    {REPORT_REASON_LABELS[r.reason]} · reported by {r.reporter?.display_name || "member"} · {formatDateTime(r.created_at)}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  {r.project ? <ProjectStatusBadge status={r.project.status} /> : null}
                  <ReportStatusBadge status={r.status} />
                </div>
              </div>
              <p className="prose-plain mt-4 rounded-[10px] bg-mist/60 px-4 py-3 text-sm text-ink-soft">{r.details}</p>
              <div className="mt-4">
                <ReportForm reportId={r.id} status={r.status} notes={r.admin_notes} />
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState icon={<FileWarning />} title="No reports in this view" />
      )}
    </>
  );
}

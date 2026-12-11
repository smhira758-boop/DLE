import type { Metadata } from "next";
import Link from "next/link";
import { ListChecks } from "lucide-react";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/misc";
import { ProjectStatusBadge } from "@/components/ui/status-badge";
import { StatusTabs } from "@/components/dashboard/status-tabs";
import { DemoBadge } from "@/components/project/review-badges";
import { requireAdmin } from "@/lib/auth/session";
import { formatDate } from "@/lib/format";
import { PROJECT_STATUS_LABELS, categoryLabel } from "@/lib/labels";
import { getProjectStatusCounts, listProjectsForAdmin } from "@/lib/queries/admin";
import type { ProjectStatus } from "@/types/domain";

export const metadata: Metadata = { title: "Listing moderation" };

const TABS: Array<ProjectStatus | "all"> = ["pending_review", "changes_requested", "published", "paused", "rejected", "archived", "draft", "all"];

export default async function AdminProjectsPage({ searchParams }: PageProps<"/admin/projects">) {
  await requireAdmin();
  const sp = await searchParams;
  const status = (TABS as string[]).includes(String(sp.status)) ? (sp.status as ProjectStatus | "all") : "pending_review";
  const [projects, counts] = await Promise.all([listProjectsForAdmin(status), getProjectStatusCounts()]);

  return (
    <>
      <PageHeader title="Listings" description="Review submissions, inspect evidence and moderate published listings." />
      <StatusTabs
        label="Listing status"
        active={status}
        hrefFor={(s) => `/admin/projects?status=${s}`}
        tabs={TABS.map((t) => ({ value: t, label: t === "all" ? "All" : PROJECT_STATUS_LABELS[t], count: t === "all" ? undefined : counts[t] }))}
      />
      {projects.length ? (
        <div className="overflow-hidden rounded-[var(--radius-card)] border border-line bg-surface">
          <table className="w-full text-sm">
            <caption className="sr-only">Listings</caption>
            <thead className="hidden bg-mist/60 text-left text-xs text-muted md:table-header-group">
              <tr>
                <th scope="col" className="px-5 py-3 font-medium">Listing</th>
                <th scope="col" className="px-5 py-3 font-medium">Creator</th>
                <th scope="col" className="px-5 py-3 font-medium">Status</th>
                <th scope="col" className="px-5 py-3 font-medium">{status === "pending_review" ? "Submitted" : "Updated"}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {projects.map((p) => (
                <tr key={p.id} className="block px-5 py-4 hover:bg-mist/40 md:table-row md:p-0">
                  <td className="block md:table-cell md:px-5 md:py-4">
                    <Link href={`/admin/projects/${p.id}`} className="font-medium text-ink hover:text-amalfi">
                      {p.title}
                    </Link>
                    <span className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-muted">
                      {categoryLabel(p.category)}
                      {p.is_demo ? <DemoBadge /> : null}
                    </span>
                  </td>
                  <td className="mt-1 block text-ink-soft md:mt-0 md:table-cell md:px-5 md:py-4">{p.creator?.display_name || "—"}
                    {p.creator_is_pro ? <span className="ml-2 rounded-full bg-navy px-2 py-0.5 text-[13px] font-medium text-cream">Pro</span> : null}
                  </td>
                  <td className="mt-2 block md:mt-0 md:table-cell md:px-5 md:py-4">
                    <ProjectStatusBadge status={p.status} />
                  </td>
                  <td className="mt-2 block text-ink-soft tabular-nums md:mt-0 md:table-cell md:px-5 md:py-4">
                    {formatDate(status === "pending_review" ? p.submitted_at : p.updated_at)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <EmptyState icon={<ListChecks />} title="Nothing in this view" description="Listings with this status will appear here." />
      )}
    </>
  );
}

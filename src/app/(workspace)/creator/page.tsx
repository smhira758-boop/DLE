import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight, FolderPlus, Inbox, PenLine } from "lucide-react";
import { LinkButton } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader, Stat } from "@/components/ui/misc";
import { ProjectStatusBadge } from "@/components/ui/status-badge";
import { requireUser } from "@/lib/auth/session";
import { formatDate } from "@/lib/format";
import { getCreatorOverview, listCreatorProjects, listReceivedApplications } from "@/lib/queries/dashboard";

export const metadata: Metadata = { title: "Creator workspace" };

export default async function CreatorOverviewPage() {
  const user = await requireUser("/creator");
  const [stats, projects, pending] = await Promise.all([
    getCreatorOverview(user.id),
    listCreatorProjects(user.id),
    listReceivedApplications(user.id, { status: "pending" }),
  ]);
  const firstName = user.profile?.display_name?.split(" ")[0];
  const attention = projects.filter((p) => p.status === "changes_requested" || p.status === "draft");

  return (
    <>
      <PageHeader
        eyebrow="Creator workspace"
        title={firstName ? `Welcome back, ${firstName}` : "Welcome back"}
        description="Your listings, the applications they receive and the lease records that follow."
        actions={<LinkButton href="/creator/projects/new" icon={<FolderPlus />}>New listing</LinkButton>}
      />

      <dl className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
        <Stat label="Total projects" value={stats.total} href="/creator/projects" />
        <Stat label="Published" value={stats.published} />
        <Stat label="Awaiting review" value={stats.awaiting} />
        <Stat label="Pending applications" value={stats.pendingApps} href="/creator/applications" />
        <Stat label="Open lease records" value={stats.activeLeases} href="/creator/leases" />
      </dl>

      {projects.length === 0 ? (
        <EmptyState
          className="mt-8"
          icon={<FolderPlus />}
          title="List your first project"
          description="Describe the product, add screenshots and a demo, upload private ownership evidence and set your lease terms. A reviewer checks every listing before it goes live."
          action={<LinkButton href="/creator/projects/new">Start a listing</LinkButton>}
        />
      ) : (
        <div className="mt-8 grid gap-6 xl:grid-cols-2">
          <Card>
            <CardHeader
              title="Pending applications"
              description="Operators waiting for your decision."
              action={<LinkButton href="/creator/applications" variant="ghost" size="sm">View all</LinkButton>}
            />
            {pending.length ? (
              <ul className="divide-y divide-line">
                {pending.slice(0, 5).map((a) => (
                  <li key={a.id}>
                    <Link
                      href={`/creator/applications?project=${a.project_id}`}
                      className="flex items-center justify-between gap-4 px-5 py-3.5 hover:bg-mist/40 sm:px-6"
                    >
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-medium text-ink">{a.operator?.display_name || "Operator"}</span>
                        <span className="block truncate text-xs text-muted">
                          {a.project?.title} · {formatDate(a.created_at)}
                        </span>
                      </span>
                      <ArrowUpRight className="size-4 shrink-0 text-muted" />
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <div className="flex items-center gap-3 px-6 py-8 text-sm text-muted">
                <Inbox className="size-4" /> No applications waiting.
              </div>
            )}
          </Card>

          <Card>
            <CardHeader
              title="Needs your attention"
              description="Drafts and listings with requested changes."
              action={<LinkButton href="/creator/projects" variant="ghost" size="sm">All projects</LinkButton>}
            />
            {attention.length ? (
              <ul className="divide-y divide-line">
                {attention.slice(0, 5).map((p) => (
                  <li key={p.id}>
                    <Link
                      href={`/creator/projects/${p.id}`}
                      className="flex items-center justify-between gap-4 px-5 py-3.5 hover:bg-mist/40 sm:px-6"
                    >
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-medium text-ink">{p.title}</span>
                        <span className="block text-xs text-muted">Updated {formatDate(p.updated_at)}</span>
                      </span>
                      <ProjectStatusBadge status={p.status} />
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <div className="flex items-center gap-3 px-6 py-8 text-sm text-muted">
                <PenLine className="size-4" /> Nothing needs editing right now.
              </div>
            )}
          </Card>
        </div>
      )}
    </>
  );
}

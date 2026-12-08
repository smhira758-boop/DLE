import type { Metadata } from "next";
import Link from "next/link";
import { FolderPlus } from "lucide-react";
import { LinkButton } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/misc";
import { ProjectStatusBadge } from "@/components/ui/status-badge";
import { ProjectCover } from "@/components/project/project-cover";
import { requireUser } from "@/lib/auth/session";
import { formatDate, formatLeasePrice } from "@/lib/format";
import { categoryLabel } from "@/lib/labels";
import { listCreatorProjects } from "@/lib/queries/dashboard";

export const metadata: Metadata = { title: "Your projects" };

export default async function CreatorProjectsPage() {
  const user = await requireUser("/creator/projects");
  const projects = await listCreatorProjects(user.id);

  return (
    <>
      <PageHeader
        title="Projects"
        description="Every listing you have started, with its review status."
        actions={<LinkButton href="/creator/projects/new" icon={<FolderPlus />}>New listing</LinkButton>}
      />
      {projects.length === 0 ? (
        <EmptyState
          icon={<FolderPlus />}
          title="No projects yet"
          description="Start a listing to describe your project, upload evidence privately and propose lease terms."
          action={<LinkButton href="/creator/projects/new">Start a listing</LinkButton>}
        />
      ) : (
        <ul className="space-y-3">
          {projects.map((p) => {
            const cover = p.project_media.find((m) => m.media_type === "image")?.file_path ?? null;
            const price = p.lease_terms ? formatLeasePrice(p.lease_terms).primary : "Terms not set";
            return (
              <li key={p.id}>
                <Link
                  href={`/creator/projects/${p.id}`}
                  className="group flex flex-col gap-4 rounded-[var(--radius-card)] border border-line bg-surface p-4 shadow-[var(--shadow-card)] transition-colors hover:border-ink/20 sm:flex-row sm:items-center"
                >
                  <ProjectCover
                    title={p.title}
                    category={p.category}
                    coverPath={cover}
                    sizes="160px"
                    className="aspect-[16/10] w-full shrink-0 rounded-[10px] border border-line sm:w-40"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="truncate text-base font-semibold text-ink group-hover:text-amalfi">{p.title}</h2>
                      <ProjectStatusBadge status={p.status} />
                    </div>
                    <p className="mt-1 line-clamp-1 text-sm text-muted">{p.tagline || "No tagline yet"}</p>
                    <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
                      <span>{categoryLabel(p.category)}</span>
                      <span className="tabular-nums">{price}</span>
                      <span>Updated {formatDate(p.updated_at)}</span>
                    </p>
                  </div>
                  <div className="shrink-0 text-sm sm:text-right">
                    {p.pending_applications ? (
                      <span className="rounded-full bg-citrus-soft px-2.5 py-1 text-xs font-medium text-[#7a4200]">
                        {p.pending_applications} pending {p.pending_applications === 1 ? "application" : "applications"}
                      </span>
                    ) : (
                      <span className="text-xs text-muted">No pending applications</span>
                    )}
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}

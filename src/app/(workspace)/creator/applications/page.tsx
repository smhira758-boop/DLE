import type { Metadata } from "next";
import Link from "next/link";
import { Inbox, X } from "lucide-react";
import { LinkButton } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/misc";
import { ReceivedApplicationCard } from "@/components/dashboard/application-card";
import { StatusTabs } from "@/components/dashboard/status-tabs";
import { requireUser } from "@/lib/auth/session";
import { listLeases, listReceivedApplications } from "@/lib/queries/dashboard";
import type { ApplicationStatus } from "@/types/domain";

export const metadata: Metadata = { title: "Applications received" };

const STATUSES = ["pending", "accepted", "declined", "all"] as const;

export default async function CreatorApplicationsPage({ searchParams }: PageProps<"/creator/applications">) {
  const sp = await searchParams;
  const user = await requireUser("/creator/applications");
  const status = (STATUSES as readonly string[]).includes(String(sp.status)) ? (sp.status as (typeof STATUSES)[number]) : "pending";
  const projectId = typeof sp.project === "string" && /^[0-9a-f-]{36}$/i.test(sp.project) ? sp.project : undefined;

  const [all, leases] = await Promise.all([
    listReceivedApplications(user.id, { status: "all", projectId }),
    listLeases(user.id, "creator"),
  ]);
  const leaseByApp = new Map(leases.filter((l) => l.application_id).map((l) => [l.application_id!, l.id]));
  const counts = (s: ApplicationStatus) => all.filter((a) => a.status === s).length;
  const visible = status === "all" ? all : all.filter((a) => a.status === status);
  const projectTitle = projectId ? all[0]?.project?.title : null;
  const qs = (s: string) => `/creator/applications?status=${s}${projectId ? `&project=${projectId}` : ""}`;

  return (
    <>
      <PageHeader title="Applications" description="Review operators who want to run your projects. Only you and the moderation team can read them." />
      {projectId ? (
        <div className="mb-4 flex flex-wrap items-center gap-2 text-sm">
          <span className="text-muted">Showing applications for</span>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface py-1 pr-1.5 pl-3 font-medium text-ink">
            {projectTitle ?? "this project"}
            <Link href={`/creator/applications?status=${status}`} aria-label="Show all projects" className="rounded-full p-0.5 text-muted hover:bg-mist hover:text-ink">
              <X className="size-3.5" />
            </Link>
          </span>
        </div>
      ) : null}
      <StatusTabs
        label="Application status"
        active={status}
        hrefFor={qs}
        tabs={[
          { value: "pending", label: "Pending", count: counts("pending") },
          { value: "accepted", label: "Accepted", count: counts("accepted") },
          { value: "declined", label: "Declined", count: counts("declined") },
          { value: "all", label: "All", count: all.length },
        ]}
      />
      {visible.length ? (
        <div className="space-y-4">
          {visible.map((a) => (
            <ReceivedApplicationCard key={a.id} app={a} leaseId={leaseByApp.get(a.id)} />
          ))}
        </div>
      ) : (
        <EmptyState
          icon={<Inbox />}
          title={status === "pending" ? "No applications waiting" : "Nothing here yet"}
          description="When operators apply to your published listings, their applications appear here."
          action={<LinkButton href="/creator/projects" variant="secondary">View your projects</LinkButton>}
        />
      )}
    </>
  );
}

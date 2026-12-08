import type { Metadata } from "next";
import { Send } from "lucide-react";
import { LinkButton } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/misc";
import { SentApplicationCard } from "@/components/dashboard/application-card";
import { StatusTabs } from "@/components/dashboard/status-tabs";
import { requireUser } from "@/lib/auth/session";
import { listLeases, listOperatorApplications } from "@/lib/queries/dashboard";
import type { ApplicationStatus } from "@/types/domain";

export const metadata: Metadata = { title: "Your applications" };

const STATUSES = ["all", "pending", "accepted", "declined", "withdrawn"] as const;

export default async function OperatorApplicationsPage({ searchParams }: PageProps<"/operator/applications">) {
  const sp = await searchParams;
  const user = await requireUser("/operator/applications");
  const status = (STATUSES as readonly string[]).includes(String(sp.status)) ? (sp.status as (typeof STATUSES)[number]) : "all";
  const [all, leases] = await Promise.all([listOperatorApplications(user.id), listLeases(user.id, "operator")]);
  const leaseByApp = new Map(leases.filter((l) => l.application_id).map((l) => [l.application_id!, l.id]));
  const count = (s: ApplicationStatus) => all.filter((a) => a.status === s).length;
  const visible = status === "all" ? all : all.filter((a) => a.status === status);

  return (
    <>
      <PageHeader title="Applications" description="Track every application you have sent to creators." />
      <StatusTabs
        label="Application status"
        active={status}
        hrefFor={(s) => `/operator/applications?status=${s}`}
        tabs={[
          { value: "all", label: "All", count: all.length },
          { value: "pending", label: "Pending", count: count("pending") },
          { value: "accepted", label: "Accepted", count: count("accepted") },
          { value: "declined", label: "Declined", count: count("declined") },
          { value: "withdrawn", label: "Withdrawn", count: count("withdrawn") },
        ]}
      />
      {visible.length ? (
        <div className="space-y-4">
          {visible.map((a) => (
            <SentApplicationCard key={a.id} app={a} leaseId={leaseByApp.get(a.id)} />
          ))}
        </div>
      ) : (
        <EmptyState
          icon={<Send />}
          title={all.length ? "No applications with this status" : "You have not applied yet"}
          description="Find a project that fits your skills and tell the creator how you would run it."
          action={<LinkButton href="/marketplace">Explore projects</LinkButton>}
        />
      )}
    </>
  );
}

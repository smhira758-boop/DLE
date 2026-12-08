import type { Metadata } from "next";
import { Handshake } from "lucide-react";
import { LinkButton } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/misc";
import { LeaseTable } from "@/components/dashboard/lease-table";
import { requireUser } from "@/lib/auth/session";
import { listLeases } from "@/lib/queries/dashboard";

export const metadata: Metadata = { title: "Lease records" };

export default async function CreatorLeasesPage() {
  const user = await requireUser("/creator/leases");
  const leases = await listLeases(user.id, "creator");
  return (
    <>
      <PageHeader title="Lease records" description="Coordination workspaces for projects you have leased to operators." />
      {leases.length ? (
        <LeaseTable leases={leases} role="creator" />
      ) : (
        <EmptyState
          icon={<Handshake />}
          title="No lease records yet"
          description="When you accept an operator's application, a shared workspace is created to record terms and handover."
          action={<LinkButton href="/creator/applications" variant="secondary">Review applications</LinkButton>}
        />
      )}
    </>
  );
}

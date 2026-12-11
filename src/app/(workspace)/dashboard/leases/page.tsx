import type { Metadata } from "next";
import { Handshake } from "lucide-react";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/misc";
import { LeaseTable } from "@/components/dashboard/lease-table";
import { requireUser } from "@/lib/auth/session";
import { listAllLeases } from "@/lib/queries/dashboard";

export const metadata: Metadata = { title: "Lease records" };

export default async function LeaseRecordsPage() {
  const user = await requireUser("/dashboard/leases");
  const leases = await listAllLeases(user.id);
  return (
    <>
      <PageHeader
        title="Lease records"
        description="Shared workspaces for every lease you are part of, as creator or operator."
      />
      {leases.length ? (
        <LeaseTable leases={leases} viewerId={user.id} />
      ) : (
        <EmptyState
          icon={<Handshake />}
          title="No lease records yet"
          description="A shared workspace opens here when a creator accepts an operator's application."
        />
      )}
    </>
  );
}

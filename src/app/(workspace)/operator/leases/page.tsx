import type { Metadata } from "next";
import { Handshake } from "lucide-react";
import { LinkButton } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/misc";
import { LeaseTable } from "@/components/dashboard/lease-table";
import { requireUser } from "@/lib/auth/session";
import { listLeases } from "@/lib/queries/dashboard";

export const metadata: Metadata = { title: "Lease records" };

export default async function OperatorLeasesPage() {
  const user = await requireUser("/operator/leases");
  const leases = await listLeases(user.id, "operator");
  return (
    <>
      <PageHeader title="Lease records" description="Projects you are coordinating with creators or currently operate." />
      {leases.length ? (
        <LeaseTable leases={leases} role="operator" />
      ) : (
        <EmptyState
          icon={<Handshake />}
          title="No lease records yet"
          description="When a creator accepts your application, the shared lease workspace appears here."
          action={<LinkButton href="/marketplace">Explore projects</LinkButton>}
        />
      )}
    </>
  );
}

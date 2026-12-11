import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { LeaseStatusBadge } from "@/components/ui/status-badge";
import { formatDate, formatDurationMonths } from "@/lib/format";
import type { LeaseRow } from "@/lib/queries/dashboard";

/** Lease records from the viewer's side: each row names the other party and the viewer's role. */
export function LeaseTable({ leases, viewerId }: { leases: LeaseRow[]; viewerId: string }) {
  return (
    <div className="overflow-hidden rounded-[var(--radius-card)] border border-line bg-surface">
      <table className="w-full text-sm">
        <caption className="sr-only">Lease records</caption>
        <thead className="hidden bg-mist/60 text-left text-xs text-muted md:table-header-group">
          <tr>
            <th scope="col" className="px-5 py-3 font-medium">Project</th>
            <th scope="col" className="px-5 py-3 font-medium">With</th>
            <th scope="col" className="px-5 py-3 font-medium">Status</th>
            <th scope="col" className="px-5 py-3 font-medium">Intended dates</th>
            <th scope="col" className="px-5 py-3"><span className="sr-only">Open</span></th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {leases.map((l) => (
            <tr key={l.id} className="block px-5 py-4 transition-colors hover:bg-mist/40 md:table-row md:p-0">
              <td className="block md:table-cell md:px-5 md:py-4">
                <Link href={`/leases/${l.id}`} className="font-medium text-ink hover:text-amalfi">
                  {l.project?.title ?? "Project"}
                </Link>
                <span className="block text-xs text-muted">
                  {formatDurationMonths(l.duration_months) ?? l.duration_note ?? "Duration to be agreed"}
                </span>
              </td>
              <td className="mt-1 block text-ink-soft md:mt-0 md:table-cell md:px-5 md:py-4">
                {(l.creator_id === viewerId ? l.operator?.display_name : l.creator?.display_name) || "—"}
                <span className="block text-xs text-muted">
                  {l.creator_id === viewerId ? "You are the creator" : "You are the operator"}
                </span>
              </td>
              <td className="mt-2 block md:mt-0 md:table-cell md:px-5 md:py-4">
                <LeaseStatusBadge status={l.status} />
              </td>
              <td className="mt-2 block text-ink-soft tabular-nums md:mt-0 md:table-cell md:px-5 md:py-4">
                {l.start_date || l.end_date ? `${formatDate(l.start_date)} – ${formatDate(l.end_date)}` : "Not set"}
              </td>
              <td className="mt-3 block md:mt-0 md:table-cell md:px-5 md:py-4 md:text-right">
                <Link
                  href={`/leases/${l.id}`}
                  className="inline-flex items-center gap-1 text-[13px] font-medium text-amalfi hover:underline"
                >
                  Open workspace <ArrowUpRight className="size-3.5" />
                </Link>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

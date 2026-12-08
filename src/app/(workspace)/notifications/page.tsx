import type { Metadata } from "next";
import Link from "next/link";
import { Bell, CheckCheck } from "lucide-react";
import { ConfirmAction } from "@/components/ui/confirm-action";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/misc";
import { markNotificationsRead } from "@/app/actions/notifications";
import { requireUser } from "@/lib/auth/session";
import { formatDateTime } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";
import type { Notification } from "@/types/domain";

export const metadata: Metadata = { title: "Notifications", robots: { index: false } };

export default async function NotificationsPage() {
  const user = await requireUser("/notifications");
  const supabase = await createClient();
  const { data } = await supabase
    .from("notifications")
    .select("*")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false })
    .limit(100);
  const items = (data ?? []) as Notification[];
  const unread = items.filter((n) => !n.read_at).length;

  return (
    <div className="container-page max-w-3xl py-8 lg:py-12">
      <PageHeader
        title="Notifications"
        description={unread ? `${unread} unread` : "You are all caught up."}
        actions={
          unread ? (
            <ConfirmAction action={markNotificationsRead.bind(null, null)} label="Mark all as read" icon={<CheckCheck />} skipConfirm />
          ) : null
        }
      />
      {items.length ? (
        <ul className="divide-y divide-line overflow-hidden rounded-[var(--radius-card)] border border-line bg-surface">
          {items.map((n) => {
            const body = (
              <div className="flex gap-3">
                <span className={cn("mt-1.5 size-2 shrink-0 rounded-full", n.read_at ? "bg-transparent" : "bg-citrus")} aria-hidden />
                <div className="min-w-0">
                  <p className={cn("text-sm", n.read_at ? "text-ink-soft" : "font-medium text-ink")}>
                    {n.title}
                    {!n.read_at ? <span className="sr-only"> (unread)</span> : null}
                  </p>
                  <p className="mt-0.5 text-sm text-muted">{n.message}</p>
                  <p className="mt-1 text-xs text-muted">{formatDateTime(n.created_at)}</p>
                </div>
              </div>
            );
            return (
              <li key={n.id}>
                {n.link ? (
                  <Link href={n.link} className="block px-5 py-4 transition-colors hover:bg-mist/40 sm:px-6">
                    {body}
                  </Link>
                ) : (
                  <div className="px-5 py-4 sm:px-6">{body}</div>
                )}
              </li>
            );
          })}
        </ul>
      ) : (
        <EmptyState icon={<Bell />} title="No notifications yet" description="Updates about your listings, applications and lease records appear here." />
      )}
    </div>
  );
}

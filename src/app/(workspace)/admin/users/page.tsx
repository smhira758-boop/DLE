import type { Metadata } from "next";
import { Ban, RotateCcw, Search, Users } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmAction } from "@/components/ui/confirm-action";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/field";
import { Avatar, PageHeader, Pagination } from "@/components/ui/misc";
import { setUserSuspension } from "@/app/actions/admin";
import { requireAdmin } from "@/lib/auth/session";
import { formatDate } from "@/lib/format";
import { listUsers } from "@/lib/queries/admin";

export const metadata: Metadata = { title: "Users" };

export default async function AdminUsersPage({ searchParams }: PageProps<"/admin/users">) {
  const me = await requireAdmin();
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q : "";
  const page = Math.max(1, Number.parseInt(typeof sp.page === "string" ? sp.page : "1", 10) || 1);
  const { users, total, pageCount } = await listUsers(q, page);

  return (
    <>
      <PageHeader title="Users" description={`${total} ${total === 1 ? "member" : "members"}. Email addresses are not shown here.`} />
      <form className="mb-6 flex max-w-md gap-2" role="search">
        <label htmlFor="user-search" className="sr-only">
          Search by name
        </label>
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted" aria-hidden />
          <Input id="user-search" name="q" defaultValue={q} placeholder="Search by name" className="pl-9" />
        </div>
        <Button type="submit" variant="secondary">
          Search
        </Button>
      </form>

      {users.length ? (
        <div className="overflow-hidden rounded-[var(--radius-card)] border border-line bg-surface">
          <ul className="divide-y divide-line">
            {users.map((u) => (
              <li key={u.id} className="flex flex-wrap items-center gap-4 px-5 py-4 sm:px-6">
                <Avatar name={u.display_name} id={u.id} />
                <div className="min-w-0 flex-1">
                  <p className="flex flex-wrap items-center gap-2 text-sm font-medium text-ink">
                    {u.display_name || "Unnamed member"}
                    {u.is_admin ? <Badge tone="brand">Administrator</Badge> : null}
                    {u.suspended_at ? <Badge tone="danger">Suspended</Badge> : null}
                    {!u.onboarded_at ? <Badge tone="outline">Profile incomplete</Badge> : null}
                  </p>
                  <p className="text-xs text-muted">
                    {[u.is_creator && "Creator", u.is_operator && "Operator"].filter(Boolean).join(" & ") || "No role yet"} · joined {formatDate(u.created_at)} · {u.project_count}{" "}
                    {u.project_count === 1 ? "listing" : "listings"}
                  </p>
                </div>
                {u.id === me.id || u.is_admin ? null : u.suspended_at ? (
                  <ConfirmAction
                    action={setUserSuspension.bind(null, u.id, false)}
                    label="Reinstate"
                    icon={<RotateCcw />}
                    title={`Reinstate ${u.display_name || "this member"}?`}
                    description="They will be able to sign in and act again. Paused listings stay paused until you make them visible."
                    note={{ label: "Note for the audit log" }}
                    confirmLabel="Reinstate"
                  />
                ) : (
                  <ConfirmAction
                    action={setUserSuspension.bind(null, u.id, true)}
                    label="Suspend"
                    icon={<Ban />}
                    variant="danger"
                    title={`Suspend ${u.display_name || "this member"}?`}
                    description="They will not be able to create listings, apply or act on lease records, and their published listings will be paused."
                    note={{ label: "Reason (recorded in the audit log)", minLength: 5 }}
                    confirmLabel="Suspend account"
                  />
                )}
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <EmptyState icon={<Users />} title="No members found" />
      )}
      <Pagination
        className="mt-8"
        page={page}
        pageCount={pageCount}
        hrefFor={(p) => `/admin/users?${new URLSearchParams({ ...(q ? { q } : {}), page: String(p) }).toString()}`}
      />
    </>
  );
}

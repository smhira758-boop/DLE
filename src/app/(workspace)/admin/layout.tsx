import type { Metadata } from "next";
import { WorkspaceFrame } from "@/components/dashboard/workspace-frame";
import { requireAdmin } from "@/lib/auth/session";

export const metadata: Metadata = { robots: { index: false, follow: false } };

const items = [
  { href: "/admin", label: "Overview", icon: "overview", exact: true },
  { href: "/admin/projects", label: "Listings", icon: "moderation" },
  { href: "/admin/reports", label: "Reports", icon: "reports" },
  { href: "/admin/users", label: "Users", icon: "users" },
  { href: "/admin/plans", label: "Plans", icon: "plans" },
] as const;

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  // Pages and every admin action check again; this keeps the nav hidden from non-admins.
  await requireAdmin();
  return (
    <WorkspaceFrame title="Administration" items={[...items]}>
      {children}
    </WorkspaceFrame>
  );
}

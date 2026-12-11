import type { ReactNode } from "react";
import { WorkspaceFrame } from "@/components/dashboard/workspace-frame";
import type { WorkspaceNavItem } from "@/components/dashboard/workspace-nav";
import { getViewerRoles } from "@/lib/queries/roles";

/** The one signed-in workspace: sidebar sections depend on the member's roles. */
export async function DashboardFrame({ children }: { children: ReactNode }) {
  const roles = await getViewerRoles();
  const items: WorkspaceNavItem[] = [{ href: "/dashboard", label: "Dashboard", icon: "overview", exact: true }];
  if (roles?.isOperator) {
    items.push(
      { href: "/operator/saved", label: "Saved", icon: "saved" },
      { href: "/operator/applications", label: "My applications", icon: "applications" },
    );
  }
  if (roles?.isCreator) {
    items.push(
      { href: "/creator/projects", label: "My listings", icon: "projects" },
      { href: "/creator/applications", label: "Applications received", icon: "received" },
    );
  }
  items.push(
    { href: "/dashboard/leases", label: "Lease records", icon: "leases" },
    { href: "/notifications", label: "Notifications", icon: "notifications" },
  );
  return (
    <WorkspaceFrame title="Dashboard" items={items}>
      {children}
    </WorkspaceFrame>
  );
}

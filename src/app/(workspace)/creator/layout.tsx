import { Plus } from "lucide-react";
import { LinkButton } from "@/components/ui/button";
import { WorkspaceFrame } from "@/components/dashboard/workspace-frame";

const items = [
  { href: "/creator", label: "Overview", icon: "overview", exact: true },
  { href: "/creator/projects", label: "Projects", icon: "projects" },
  { href: "/creator/applications", label: "Applications", icon: "applications" },
  { href: "/creator/leases", label: "Lease records", icon: "leases" },
] as const;

export default function CreatorLayout({ children }: { children: React.ReactNode }) {
  return (
    <WorkspaceFrame
      title="Creator workspace"
      items={[...items]}
      aside={
        <LinkButton href="/creator/projects/new" size="sm" icon={<Plus />} className="w-full">
          New listing
        </LinkButton>
      }
    >
      {children}
    </WorkspaceFrame>
  );
}

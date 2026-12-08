import { Compass } from "lucide-react";
import { LinkButton } from "@/components/ui/button";
import { WorkspaceFrame } from "@/components/dashboard/workspace-frame";

const items = [
  { href: "/operator", label: "Overview", icon: "overview", exact: true },
  { href: "/operator/saved", label: "Saved projects", icon: "saved" },
  { href: "/operator/applications", label: "Applications", icon: "applications" },
  { href: "/operator/leases", label: "Lease records", icon: "leases" },
] as const;

export default function OperatorLayout({ children }: { children: React.ReactNode }) {
  return (
    <WorkspaceFrame
      title="Operator workspace"
      items={[...items]}
      aside={
        <LinkButton href="/marketplace" size="sm" variant="secondary" icon={<Compass />} className="w-full">
          Explore projects
        </LinkButton>
      }
    >
      {children}
    </WorkspaceFrame>
  );
}

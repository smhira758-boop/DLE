import type { ReactNode } from "react";
import { WorkspaceNav, type WorkspaceNavItem } from "@/components/dashboard/workspace-nav";

export function WorkspaceFrame({
  title,
  items,
  aside,
  children,
}: {
  title: string;
  items: WorkspaceNavItem[];
  aside?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="container-page grid gap-6 py-6 lg:grid-cols-[220px_minmax(0,1fr)] lg:gap-10 lg:py-10">
      <div className="border-b border-line pb-3 lg:border-0 lg:pb-0">
        <div className="lg:sticky lg:top-24">
          <WorkspaceNav title={title} items={items} />
          {aside ? <div className="mt-6 hidden px-1 lg:block">{aside}</div> : null}
        </div>
      </div>
      <div className="min-w-0">{children}</div>
    </div>
  );
}

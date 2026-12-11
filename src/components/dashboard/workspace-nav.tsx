"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Bell,
  Bookmark,
  CreditCard,
  FileWarning,
  FolderKanban,
  Handshake,
  Inbox,
  MailOpen,
  LayoutDashboard,
  ListChecks,
  Users,
} from "lucide-react";
import { cn } from "@/lib/utils";

const ICONS = {
  overview: LayoutDashboard,
  projects: FolderKanban,
  applications: Inbox,
  leases: Handshake,
  saved: Bookmark,
  moderation: ListChecks,
  reports: FileWarning,
  users: Users,
  received: MailOpen,
  notifications: Bell,
  plans: CreditCard,
} as const;

export interface WorkspaceNavItem {
  href: string;
  label: string;
  icon: keyof typeof ICONS;
  exact?: boolean;
}

export function WorkspaceNav({ title, items }: { title: string; items: WorkspaceNavItem[] }) {
  const pathname = usePathname();
  const active = (item: WorkspaceNavItem) =>
    item.exact ? pathname === item.href : pathname === item.href || pathname.startsWith(`${item.href}/`);

  return (
    <nav aria-label={title}>
      <p className="eyebrow hidden px-3 pb-3 lg:block">{title}</p>
      <ul className="-mx-1 flex gap-1 overflow-x-auto px-1 pb-1 lg:mx-0 lg:flex-col lg:overflow-visible lg:px-0">
        {items.map((item) => {
          const Icon = ICONS[item.icon];
          const isActive = active(item);
          return (
            <li key={item.href} className="shrink-0">
              <Link
                href={item.href}
                aria-current={isActive ? "page" : undefined}
                className={cn(
                  "flex items-center gap-2.5 rounded-[10px] px-3 py-2 text-sm whitespace-nowrap transition-colors",
                  isActive
                    ? "bg-surface font-medium text-ink shadow-[var(--shadow-card)] ring-1 ring-line"
                    : "text-ink-soft hover:bg-mist hover:text-ink",
                )}
              >
                <Icon className={cn("size-4", isActive ? "text-amalfi" : "text-muted")} aria-hidden />
                {item.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

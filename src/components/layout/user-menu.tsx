"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Bell, Briefcase, FolderKanban, LogOut, Settings, ShieldCheck } from "lucide-react";
import { Avatar } from "@/components/ui/misc";
import type { MenuUser } from "@/components/layout/nav-client";

export function UserMenu({ user }: { user: MenuUser }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onClick = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onClick);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const item =
    "flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm text-ink-soft hover:bg-mist hover:text-ink [&_svg]:size-4 [&_svg]:text-muted";

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label="Account menu"
        className="rounded-full ring-offset-2 transition-shadow hover:ring-2 hover:ring-line"
      >
        <Avatar name={user.name} />
      </button>
      {open ? (
        <div
          role="menu"
          className="absolute right-0 mt-2 w-64 rounded-[14px] border border-line bg-surface p-1.5 shadow-[var(--shadow-raised)] animate-fade-up"
        >
          <div className="px-2.5 py-2">
            <p className="truncate text-sm font-medium text-ink">{user.name}</p>
            {user.email ? <p className="truncate text-xs text-muted">{user.email}</p> : null}
          </div>
          <div className="my-1 h-px bg-line" />
          <Link role="menuitem" href="/creator" className={item} onClick={() => setOpen(false)}>
            <FolderKanban /> Creator workspace
          </Link>
          <Link role="menuitem" href="/operator" className={item} onClick={() => setOpen(false)}>
            <Briefcase /> Operator workspace
          </Link>
          {user.isAdmin ? (
            <Link role="menuitem" href="/admin" className={item} onClick={() => setOpen(false)}>
              <ShieldCheck /> Administration
            </Link>
          ) : null}
          <Link role="menuitem" href="/notifications" className={item} onClick={() => setOpen(false)}>
            <Bell /> Notifications
          </Link>
          <Link role="menuitem" href="/settings" className={item} onClick={() => setOpen(false)}>
            <Settings /> Settings
          </Link>
          <div className="my-1 h-px bg-line" />
          <form action="/auth/sign-out" method="post">
            <button type="submit" role="menuitem" className={`${item} w-full`}>
              <LogOut /> Sign out
            </button>
          </form>
        </div>
      ) : null}
    </div>
  );
}

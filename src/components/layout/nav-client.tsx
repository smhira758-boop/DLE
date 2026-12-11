"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Menu, X } from "lucide-react";
import { mainNav } from "@/config/site";
import { buttonClasses } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export interface MenuUser {
  id: string;
  name: string;
  email: string | null;
  isAdmin: boolean;
}

function isActive(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function MainNavLinks() {
  const pathname = usePathname();
  return (
    <nav aria-label="Main" className="hidden items-center gap-1 md:flex">
      {mainNav.map((item) => (
        <Link
          key={item.href}
          href={item.href}
          aria-current={isActive(pathname, item.href) ? "page" : undefined}
          className={cn(
            "rounded-full px-3 py-1.5 text-sm text-ink-soft transition-colors hover:bg-mist hover:text-ink",
            isActive(pathname, item.href) && "text-ink font-medium",
          )}
        >
          {item.label}
        </Link>
      ))}
    </nav>
  );
}

export function MobileNav({ user }: { user: MenuUser | null }) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();

  // Close when the route changes.
  const [lastPath, setLastPath] = useState(pathname);
  if (pathname !== lastPath) {
    setLastPath(pathname);
    setOpen(false);
  }

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open]);

  return (
    <div className="ml-auto md:hidden">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-controls="mobile-menu"
        aria-label={open ? "Close menu" : "Open menu"}
        className="inline-flex size-10 items-center justify-center rounded-full text-ink hover:bg-mist"
      >
        {open ? <X className="size-5" /> : <Menu className="size-5" />}
      </button>
      {open ? (
        <div
          id="mobile-menu"
          className="fixed inset-x-0 top-16 bottom-0 z-40 overflow-y-auto border-t border-line bg-background px-5 pt-4 pb-10 animate-fade-up"
        >
          <nav aria-label="Mobile" className="flex flex-col">
            {mainNav.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="border-b border-line py-4 text-lg font-medium text-ink"
                aria-current={isActive(pathname, item.href) ? "page" : undefined}
              >
                {item.label}
              </Link>
            ))}
            {user ? (
              <>
                {user.isAdmin ? (
                  <Link href="/admin" className="border-b border-line py-4 text-lg font-medium text-ink">
                    Administration
                  </Link>
                ) : null}
                <Link href="/dashboard" className="border-b border-line py-4 text-lg font-medium text-ink">
                  Dashboard
                </Link>
                <Link href="/notifications" className="border-b border-line py-4 text-lg font-medium text-ink">
                  Notifications
                </Link>
                <Link href="/settings" className="border-b border-line py-4 text-lg font-medium text-ink">
                  Settings
                </Link>
              </>
            ) : null}
          </nav>
          <div className="mt-6 flex flex-col gap-3">
            {user ? (
              <form action="/auth/sign-out" method="post">
                <button type="submit" className={buttonClasses("secondary", "lg", "w-full")}>
                  Sign out
                </button>
              </form>
            ) : (
              <>
                <Link href="/auth/sign-up" className={buttonClasses("primary", "lg", "w-full")}>
                  Get started
                </Link>
                <Link href="/auth/sign-in" className={buttonClasses("secondary", "lg", "w-full")}>
                  Sign in
                </Link>
              </>
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}

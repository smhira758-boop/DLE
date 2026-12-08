import Link from "next/link";
import { Bell } from "lucide-react";
import { LinkButton } from "@/components/ui/button";
import { Logo } from "@/components/layout/logo";
import { MainNavLinks, MobileNav } from "@/components/layout/nav-client";
import { UserMenu } from "@/components/layout/user-menu";
import { getSessionUser, workspaceHome } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";

async function unreadCount(userId: string) {
  try {
    const supabase = await createClient();
    const { count } = await supabase
      .from("notifications")
      .select("id", { count: "exact", head: true })
      .eq("user_id", userId)
      .is("read_at", null);
    return count ?? 0;
  } catch {
    return 0;
  }
}

export async function SiteHeader() {
  const user = await getSessionUser();
  const unread = user ? await unreadCount(user.id) : 0;
  const menuUser = user
    ? {
        name: user.profile?.display_name || user.email || "Account",
        email: user.email,
        isAdmin: user.isAdmin,
        home: workspaceHome(user),
      }
    : null;

  return (
    <header className="sticky top-0 z-40 border-b border-line/80 bg-background/85 backdrop-blur-md supports-[backdrop-filter]:bg-background/75">
      <div className="container-page flex h-16 items-center gap-6">
        <Logo />
        <MainNavLinks />
        <div className="ml-auto hidden items-center gap-2 md:flex">
          {menuUser ? (
            <>
              <Link
                href="/notifications"
                className="relative inline-flex size-9 items-center justify-center rounded-full text-ink-soft transition-colors hover:bg-mist hover:text-ink"
                aria-label={unread ? `Notifications, ${unread} unread` : "Notifications"}
              >
                <Bell className="size-[18px]" />
                {unread ? (
                  <span className="absolute top-1.5 right-1.5 flex min-w-4 items-center justify-center rounded-full bg-citrus px-1 text-[10px] leading-4 font-semibold text-ink">
                    {unread > 9 ? "9+" : unread}
                  </span>
                ) : null}
              </Link>
              <LinkButton href={menuUser.home} variant="secondary" size="sm">
                Workspace
              </LinkButton>
              <UserMenu user={menuUser} />
            </>
          ) : (
            <>
              <LinkButton href="/auth/sign-in" variant="ghost" size="sm">
                Sign in
              </LinkButton>
              <LinkButton href="/auth/sign-up" variant="primary" size="sm">
                Get started
              </LinkButton>
            </>
          )}
        </div>
        <MobileNav user={menuUser} unread={unread} />
      </div>
    </header>
  );
}

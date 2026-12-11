import { Suspense } from "react";
import Link from "next/link";
import { Bell } from "lucide-react";
import { LinkButton } from "@/components/ui/button";
import { Logo } from "@/components/layout/logo";
import { MainNavLinks, MobileNav, type MenuUser } from "@/components/layout/nav-client";
import { UserMenu } from "@/components/layout/user-menu";
import { getSessionUser } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";

const bellClass =
  "relative inline-flex size-9 items-center justify-center rounded-full text-ink-soft transition-colors hover:bg-mist hover:text-ink";

/** Streams in after the header shell so the unread count never holds up the page. */
async function NotificationsBell({ userId }: { userId: string }) {
  let unread = 0;
  try {
    const supabase = await createClient();
    const { count } = await supabase
      .from("notifications")
      .select("id", { count: "exact", head: true })
      .eq("user_id", userId)
      .is("read_at", null);
    unread = count ?? 0;
  } catch {
    unread = 0;
  }
  return (
    <Link href="/notifications" className={bellClass} aria-label={unread ? `Notifications, ${unread} unread` : "Notifications"}>
      <Bell className="size-[18px]" />
      {unread ? (
        <span className="absolute -top-0.5 -right-0.5 flex min-w-5 items-center justify-center rounded-full bg-citrus px-1 text-[13px] leading-5 font-semibold text-ink">
          {unread > 9 ? "9+" : unread}
        </span>
      ) : null}
    </Link>
  );
}

function BellPlaceholder() {
  return (
    <Link href="/notifications" className={bellClass} aria-label="Notifications">
      <Bell className="size-[18px]" />
    </Link>
  );
}

export async function SiteHeader() {
  const user = await getSessionUser();
  const menuUser: MenuUser | null = user
    ? {
        id: user.id,
        name: user.profile?.display_name || user.email || "Account",
        email: user.email,
        isAdmin: user.isAdmin,
      }
    : null;

  return (
    <header className="sticky top-0 z-40 border-b border-line/80 bg-background/85 backdrop-blur-md supports-[backdrop-filter]:bg-background/75">
      <div className="container-page flex h-16 items-center gap-6">
        <Logo href={user ? "/dashboard" : "/"} />
        <MainNavLinks />
        <div className="ml-auto hidden items-center gap-2 md:flex">
          {menuUser ? (
            <>
              <Suspense fallback={<BellPlaceholder />}>
                <NotificationsBell userId={menuUser.id} />
              </Suspense>
              <LinkButton href="/dashboard" variant="secondary" size="sm">
                Dashboard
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
        <MobileNav user={menuUser} />
      </div>
    </header>
  );
}

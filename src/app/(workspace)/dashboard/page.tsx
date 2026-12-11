import type { Metadata } from "next";
import Link from "next/link";
import { cookies } from "next/headers";
import { Suspense } from "react";
import { Compass, FolderPlus } from "lucide-react";
import { DisplayNameBanner, Greeting, NAME_BANNER_COOKIE } from "@/components/dashboard/dashboard-client";
import {
  ApplicationsReceivedSection,
  LeasesSection,
  MyApplicationsSection,
  MyListingsSection,
  NotificationsSection,
  ForYouSection,
  OverviewSection,
  RecommendedSection,
  SavedSection,
  SectionFallback,
  type DashboardView,
} from "@/components/dashboard/dashboard-sections";
import { LinkButton } from "@/components/ui/button";
import { requireUser } from "@/lib/auth/session";
import { isDefaultDisplayName } from "@/lib/format";
import { getViewerRoles } from "@/lib/queries/roles";
import { getPlan } from "@/lib/queries/plan";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Dashboard", robots: { index: false } };

export default async function DashboardPage({ searchParams }: PageProps<"/dashboard">) {
  const [user, sp, roles, cookieStore, { plan }] = await Promise.all([
    requireUser("/dashboard"),
    searchParams,
    getViewerRoles(),
    cookies(),
    getPlan(),
  ]);
  const isCreator = roles?.isCreator ?? false;
  const isOperator = roles?.isOperator ?? true;
  const both = isCreator && isOperator;

  const requested = sp.view === "listing" || sp.view === "operating" ? sp.view : null;
  const view: DashboardView = both
    ? (requested ?? (roles?.ownsProjects ? "listing" : "operating"))
    : isCreator
      ? "listing"
      : "operating";

  const displayName = user.profile?.display_name ?? "";
  const defaultName = isDefaultDisplayName(displayName);
  const showNameBanner = defaultName && !cookieStore.get(NAME_BANNER_COOKIE);

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-4 pb-6">
        <div className="space-y-1">
          <h1 className="text-[28px] leading-tight font-semibold tracking-tight text-ink sm:text-[32px]">
            <Greeting name={defaultName ? null : displayName} />
          </h1>
          <p className="text-[15px] text-muted">
            {view === "listing"
              ? "Your listings, the operators who apply and the leases that follow."
              : "Projects worth a look, your shortlist and your applications."}
          </p>
        </div>
        {view === "listing" ? (
          <LinkButton href="/creator/projects/new" variant="secondary" icon={<FolderPlus />}>
            New listing
          </LinkButton>
        ) : (
          <LinkButton href="/marketplace" variant="secondary" icon={<Compass />}>
            Explore projects
          </LinkButton>
        )}
      </div>

      {showNameBanner ? <DisplayNameBanner /> : null}

      {both ? (
        <div role="tablist" aria-label="Dashboard view" className="mb-6 inline-flex rounded-[12px] bg-mist p-1">
          {(
            [
              ["operating", "Operating"],
              ["listing", "My listings"],
            ] as const
          ).map(([value, label]) => (
            <Link
              key={value}
              role="tab"
              aria-selected={view === value}
              href={`/dashboard?view=${value}`}
              scroll={false}
              className={cn(
                "rounded-[9px] px-4 py-1.5 text-sm font-medium transition-colors",
                view === value ? "bg-surface text-ink shadow-[var(--shadow-card)]" : "text-ink-soft hover:text-ink",
              )}
            >
              {label}
            </Link>
          ))}
        </div>
      ) : null}

      <div className="space-y-6">
        {plan === "pro" && isOperator ? (
          <Suspense fallback={<SectionFallback title="Recommended for you" />}>
            <ForYouSection userId={user.id} />
          </Suspense>
        ) : null}
        <Suspense key={`overview-${view}`} fallback={<SectionFallback title="Getting started" rows={3} />}>
          <OverviewSection userId={user.id} displayName={displayName} view={view} />
        </Suspense>

        {view === "operating" ? (
          <>
            <Suspense fallback={<SectionFallback title="Recommended projects" />}>
              <RecommendedSection />
            </Suspense>
            <div className="grid gap-6 xl:grid-cols-2">
              <Suspense fallback={<SectionFallback title="Saved" />}>
                <SavedSection userId={user.id} />
              </Suspense>
              <Suspense fallback={<SectionFallback title="My applications" />}>
                <MyApplicationsSection userId={user.id} />
              </Suspense>
            </div>
          </>
        ) : (
          <div className="grid gap-6 xl:grid-cols-2">
            <Suspense fallback={<SectionFallback title="My listings" />}>
              <MyListingsSection userId={user.id} />
            </Suspense>
            <Suspense fallback={<SectionFallback title="Applications received" />}>
              <ApplicationsReceivedSection userId={user.id} />
            </Suspense>
          </div>
        )}

        <div className="grid gap-6 xl:grid-cols-2">
          <Suspense fallback={null}>
            <LeasesSection userId={user.id} />
          </Suspense>
          <Suspense fallback={null}>
            <NotificationsSection userId={user.id} />
          </Suspense>
        </div>
      </div>
    </>
  );
}

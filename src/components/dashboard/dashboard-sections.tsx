import Link from "next/link";
import { cache, type ReactNode } from "react";
import { ArrowRight, ArrowUpRight, Check, Compass, FolderPlus } from "lucide-react";
import { CopyLinkButton } from "@/components/dashboard/dashboard-client";
import { ProjectCard } from "@/components/marketplace/project-card";
import { LinkButton } from "@/components/ui/button";
import { Stat } from "@/components/ui/misc";
import { ApplicationStatusBadge, LeaseStatusBadge, ProjectStatusBadge } from "@/components/ui/status-badge";
import { siteConfig } from "@/config/site";
import { formatDate, formatDateTime, isDefaultDisplayName } from "@/lib/format";
import { OPEN_LEASE_STATUSES } from "@/lib/labels";
import { nicheLabel } from "@/lib/niches";
import {
  getCreatorOverview,
  getListingProgress,
  getOperatorNiches,
  getOperatorOverview,
  listAllLeases,
  listCreatorProjects,
  listOperatorApplications,
  listReceivedApplications,
  listRecentNotifications,
  listSavedProjects,
} from "@/lib/queries/dashboard";
import { getFeaturedListings } from "@/lib/queries/marketplace";
import { getRecommendationsFor } from "@/lib/queries/recommendations";
import { cn } from "@/lib/utils";

export type DashboardView = "operating" | "listing";

// Several sections read the same rows; fetch each list once per request.
const creatorProjects = cache(listCreatorProjects);
const allLeases = cache(listAllLeases);

// ---------------------------------------------------------------------------
// Building blocks
// ---------------------------------------------------------------------------
function Section({
  title,
  description,
  href,
  linkLabel = "View all",
  children,
}: {
  title: string;
  description?: string;
  href?: string;
  linkLabel?: string;
  children: ReactNode;
}) {
  return (
    <section className="space-y-3">
      <div className="flex items-end justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold text-ink">{title}</h2>
          {description ? <p className="text-sm text-muted">{description}</p> : null}
        </div>
        {href ? (
          <Link href={href} className="inline-flex shrink-0 items-center gap-1 text-sm font-medium text-amalfi hover:underline">
            {linkLabel} <ArrowRight className="size-3.5" aria-hidden />
          </Link>
        ) : null}
      </div>
      {children}
    </section>
  );
}

/** An empty state that says what to do next, with exactly one button. */
function ActionCard({ title, body, action }: { title: string; body: ReactNode; action: ReactNode }) {
  return (
    <div className="flex flex-col gap-4 rounded-[var(--radius-card)] border border-line bg-surface p-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0">
        <p className="text-[15px] font-medium text-ink">{title}</p>
        <div className="mt-0.5 text-sm text-muted">{body}</div>
      </div>
      <div className="shrink-0">{action}</div>
    </div>
  );
}

function ListCard({ children }: { children: ReactNode }) {
  return <ul className="divide-y divide-line overflow-hidden rounded-[var(--radius-card)] border border-line bg-surface">{children}</ul>;
}

const rowLink = "flex items-center justify-between gap-4 p-4 transition-colors hover:bg-mist/40";

export function SectionFallback({ title, rows = 2 }: { title: string; rows?: number }) {
  // Static outline: the section heading is real, only the rows wait for data.
  return (
    <section className="space-y-3" aria-busy="true">
      <h2 className="text-lg font-semibold text-ink">{title}</h2>
      <div className="divide-y divide-line rounded-[var(--radius-card)] border border-line bg-surface">
        {Array.from({ length: rows }, (_, i) => (
          <div key={i} className="h-[68px]" />
        ))}
      </div>
    </section>
  );
}

// ---------------------------------------------------------------------------
// Overview: stats once there is activity, otherwise a getting-started checklist
// ---------------------------------------------------------------------------
interface Step {
  label: string;
  done: boolean;
  href: string;
  cta: string;
}

function GettingStarted({ steps }: { steps: Step[] }) {
  const next = steps.find((s) => !s.done);
  const doneCount = steps.filter((s) => s.done).length;
  return (
    <section aria-labelledby="getting-started" className="rounded-[var(--radius-card)] border border-line bg-surface p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="getting-started" className="text-lg font-semibold text-ink">
          Getting started
        </h2>
        <p className="text-sm text-muted">
          {doneCount} of {steps.length} done
        </p>
      </div>
      <ol className="mt-3 space-y-2">
        {steps.map((s, i) => (
          <li key={s.label} className="flex items-center justify-between gap-4 rounded-[10px] bg-mist/50 p-3">
            <span className="flex items-center gap-3">
              <span
                className={cn(
                  "flex size-7 shrink-0 items-center justify-center rounded-full text-[13px] font-semibold",
                  s.done ? "bg-success text-white" : "border border-line-strong bg-surface text-ink-soft",
                )}
                aria-hidden
              >
                {s.done ? <Check className="size-4" /> : i + 1}
              </span>
              <span className={cn("text-[15px]", s.done ? "text-muted line-through" : "font-medium text-ink")}>
                {s.label}
                <span className="sr-only">{s.done ? " (done)" : " (to do)"}</span>
              </span>
            </span>
            {!s.done ? (
              s === next ? (
                <LinkButton href={s.href} size="sm" variant="primary">
                  {s.cta}
                </LinkButton>
              ) : (
                <Link href={s.href} className="text-sm font-medium text-amalfi hover:underline">
                  {s.cta}
                </Link>
              )
            ) : null}
          </li>
        ))}
      </ol>
    </section>
  );
}

export async function OverviewSection({
  userId,
  displayName,
  view,
}: {
  userId: string;
  displayName: string;
  view: DashboardView;
}) {
  const leases = await allLeases(userId);
  const openLeases = leases.filter((l) => OPEN_LEASE_STATUSES.includes(l.status)).length;
  const profileDone = !isDefaultDisplayName(displayName);

  if (view === "operating") {
    const s = await getOperatorOverview(userId);
    const stats = [
      { label: "Saved projects", value: s.saved, href: "/operator/saved" },
      { label: "Pending applications", value: s.pending, href: "/operator/applications?status=pending" },
      { label: "Accepted applications", value: s.accepted, href: "/operator/applications?status=accepted" },
      { label: "Open lease records", value: openLeases, href: "/dashboard/leases" },
    ].filter((x) => x.value > 0);
    const applied = s.pending + s.accepted > 0;
    if (stats.length === 0 || !applied) {
      return (
        <GettingStarted
          steps={[
            { label: "Set up your profile", done: profileDone, href: "/settings", cta: "Edit profile" },
            { label: "Apply to your first project", done: applied, href: "/marketplace", cta: "Explore projects" },
            { label: "Start your first lease", done: leases.length > 0, href: "/operator/applications", cta: "View applications" },
          ]}
        />
      );
    }
    return <StatGrid stats={stats} />;
  }

  const [s, projects] = await Promise.all([getCreatorOverview(userId), creatorProjects(userId)]);
  const firstDraftId = projects.find((p) => p.status === "draft" || p.status === "changes_requested")?.id ?? null;
  const stats = [
    { label: "Listings", value: s.total, href: "/creator/projects" },
    { label: "Published", value: s.published, href: "/creator/projects" },
    { label: "Awaiting review", value: s.awaiting, href: "/creator/projects" },
    { label: "Pending applications", value: s.pendingApps, href: "/creator/applications" },
    { label: "Open lease records", value: openLeases, href: "/dashboard/leases" },
  ].filter((x) => x.value > 0);
  const submitted = s.published + s.awaiting > 0;
  if (!submitted) {
    return (
      <GettingStarted
        steps={[
          { label: "Set up your profile", done: profileDone, href: "/settings", cta: "Edit profile" },
          {
            label: "Publish your first listing",
            done: submitted,
            href: firstDraftId ? `/creator/projects/${firstDraftId}/edit` : "/creator/projects/new",
            cta: firstDraftId ? "Continue listing" : "New listing",
          },
          { label: "Start your first lease", done: leases.length > 0, href: "/creator/applications", cta: "View applications" },
        ]}
      />
    );
  }
  return <StatGrid stats={stats} />;
}

function StatGrid({ stats }: { stats: Array<{ label: string; value: number; href: string }> }) {
  return (
    <dl className="grid grid-cols-2 gap-4 md:grid-cols-4">
      {stats.map((s) => (
        <Stat key={s.label} label={s.label} value={s.value} href={s.href} />
      ))}
    </dl>
  );
}

// ---------------------------------------------------------------------------
// Operator sections
// ---------------------------------------------------------------------------
/** Pro: concierge matches from the member's private preferences, shown first. */
export async function ForYouSection({ userId }: { userId: string }) {
  const matches = await getRecommendationsFor(userId);
  return (
    <Section
      title="Recommended for you"
      description="Matched to the skills and budget in your private preferences. Pro members see these first."
      href="/settings"
      linkLabel="Edit preferences"
    >
      {matches.length ? (
        <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {matches.map((m) => (
            <li key={m.listing.id} className="flex flex-col gap-2">
              <ProjectCard listing={m.listing} className="h-full" />
              <p className="text-[13px] text-ink-soft">{m.reasons.join(" · ")}</p>
            </li>
          ))}
        </ul>
      ) : (
        <ActionCard
          title="No close matches yet"
          body="Add the skills you work with and your monthly budget, and matching listings will appear here as they are published."
          action={
            <LinkButton href="/settings" variant="secondary">
              Update preferences
            </LinkButton>
          }
        />
      )}
    </Section>
  );
}

export async function RecommendedSection() {
  const listings = await getFeaturedListings(3);
  return (
    <Section title="Recommended projects" description="The newest listings that passed review." href="/marketplace" linkLabel="Explore all">
      {listings.length ? (
        <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {listings.map((l) => (
            <li key={l.id}>
              <ProjectCard listing={l} className="h-full" />
            </li>
          ))}
        </ul>
      ) : (
        <ActionCard
          title="No projects are published yet"
          body="Listings appear here as soon as they pass review."
          action={
            <LinkButton href="/marketplace" variant="secondary" icon={<Compass />}>
              Open marketplace
            </LinkButton>
          }
        />
      )}
    </Section>
  );
}

export async function SavedSection({ userId }: { userId: string }) {
  const [saved, niches] = await Promise.all([listSavedProjects(userId), getOperatorNiches(userId)]);
  const visible = saved.filter((s) => s.project).slice(0, 4);
  const nicheText = niches.length ? niches.map(nicheLabel).join(", ") : null;
  return (
    <Section title="Saved" href={visible.length ? "/operator/saved" : undefined}>
      {visible.length ? (
        <ListCard>
          {visible.map(({ id, project }) => (
            <li key={id}>
              <Link href={`/projects/${project!.slug}`} className={rowLink}>
                <span className="min-w-0">
                  <span className="block truncate text-[15px] font-medium text-ink">{project!.title}</span>
                  <span className="block truncate text-sm text-muted">{project!.tagline}</span>
                </span>
                <ArrowUpRight className="size-4 shrink-0 text-muted" aria-hidden />
              </Link>
            </li>
          ))}
        </ListCard>
      ) : (
        <ActionCard
          title="Save projects to compare them"
          body={
            nicheText
              ? `Your niches: ${nicheText}. Save any listing to keep it here.`
              : "Save any listing to keep it here."
          }
          action={
            <LinkButton href="/marketplace" variant="secondary" icon={<Compass />}>
              Browse projects
            </LinkButton>
          }
        />
      )}
    </Section>
  );
}

export async function MyApplicationsSection({ userId }: { userId: string }) {
  const apps = (await listOperatorApplications(userId)).slice(0, 5);
  return (
    <Section title="My applications" href={apps.length ? "/operator/applications" : undefined}>
      {apps.length ? (
        <ListCard>
          {apps.map((a) => (
            <li key={a.id}>
              <Link href={a.project ? `/projects/${a.project.slug}` : "/operator/applications"} className={rowLink}>
                <span className="min-w-0">
                  <span className="block truncate text-[15px] font-medium text-ink">{a.project?.title ?? "Project"}</span>
                  <span className="block text-sm text-muted">Submitted {formatDate(a.created_at)}</span>
                </span>
                <ApplicationStatusBadge status={a.status} />
              </Link>
            </li>
          ))}
        </ListCard>
      ) : (
        <ActionCard
          title="No applications yet"
          body="Find a project you could run and apply with your operating plan."
          action={
            <LinkButton href="/marketplace" variant="secondary" icon={<Compass />}>
              Find a project
            </LinkButton>
          }
        />
      )}
    </Section>
  );
}

// ---------------------------------------------------------------------------
// Creator sections
// ---------------------------------------------------------------------------
export async function MyListingsSection({ userId }: { userId: string }) {
  const projects = (await creatorProjects(userId)).slice(0, 5);
  const progress = await getListingProgress(projects.filter((p) => p.status === "draft" || p.status === "changes_requested"));
  return (
    <Section title="My listings" href={projects.length ? "/creator/projects" : undefined}>
      {projects.length ? (
        <ListCard>
          {projects.map((p) => {
            const prog = progress.get(p.id);
            const editable = p.status === "draft" || p.status === "changes_requested";
            return (
              <li key={p.id} className="p-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <Link href={`/creator/projects/${p.id}`} className="min-w-0 hover:text-amalfi">
                    <span className="block truncate text-[15px] font-medium text-ink">{p.title}</span>
                    <span className="block text-sm text-muted">Updated {formatDate(p.updated_at)}</span>
                  </Link>
                  <ProjectStatusBadge status={p.status} />
                </div>
                {editable && prog ? (
                  <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-center">
                    <div className="flex-1">
                      <p className="text-sm text-ink-soft">
                        Listing {prog.done} of {prog.total} steps done
                      </p>
                      <div
                        className="mt-1.5 h-2 overflow-hidden rounded-full bg-mist"
                        role="progressbar"
                        aria-valuemin={0}
                        aria-valuemax={prog.total}
                        aria-valuenow={prog.done}
                        aria-label={`${p.title}: ${prog.done} of ${prog.total} steps done`}
                      >
                        <div className="h-full rounded-full bg-amalfi" style={{ width: `${(prog.done / prog.total) * 100}%` }} />
                      </div>
                    </div>
                    <LinkButton href={`/creator/projects/${p.id}/edit`} variant="secondary" size="sm">
                      Continue listing
                    </LinkButton>
                  </div>
                ) : null}
              </li>
            );
          })}
        </ListCard>
      ) : (
        <ActionCard
          title="List your first project"
          body="Describe it, add screenshots and evidence, and set your lease terms. A person reviews it before it goes live."
          action={
            <LinkButton href="/creator/projects/new" variant="secondary" icon={<FolderPlus />}>
              New listing
            </LinkButton>
          }
        />
      )}
    </Section>
  );
}

export async function ApplicationsReceivedSection({ userId }: { userId: string }) {
  const [pending, projects] = await Promise.all([
    listReceivedApplications(userId, { status: "pending" }),
    creatorProjects(userId),
  ]);
  const published = projects.find((p) => p.status === "published");
  const draft = projects.find((p) => p.status === "draft" || p.status === "changes_requested");
  return (
    <Section title="Applications received" href={pending.length ? "/creator/applications" : undefined}>
      {pending.length ? (
        <ListCard>
          {pending.slice(0, 5).map((a) => (
            <li key={a.id}>
              <Link href={`/creator/applications?project=${a.project_id}`} className={rowLink}>
                <span className="min-w-0">
                  <span className="block truncate text-[15px] font-medium text-ink">{a.operator?.display_name || "Operator"}</span>
                  <span className="block truncate text-sm text-muted">
                    {a.project?.title} · {formatDate(a.created_at)}
                  </span>
                </span>
                <ArrowUpRight className="size-4 shrink-0 text-muted" aria-hidden />
              </Link>
            </li>
          ))}
        </ListCard>
      ) : published ? (
        <ActionCard
          title="No applications yet"
          body={`Share “${published.title}” with people who could run it.`}
          action={<CopyLinkButton url={`${siteConfig.url}/projects/${published.slug}`} />}
        />
      ) : (
        <ActionCard
          title="No applications yet"
          body="Operators can apply once a listing is published."
          action={
            draft ? (
              <LinkButton href={`/creator/projects/${draft.id}/edit`} variant="secondary">
                Continue listing
              </LinkButton>
            ) : (
              <LinkButton href="/creator/projects/new" variant="secondary" icon={<FolderPlus />}>
                New listing
              </LinkButton>
            )
          }
        />
      )}
    </Section>
  );
}

// ---------------------------------------------------------------------------
// Shared sections (rendered only when there is something to show)
// ---------------------------------------------------------------------------
export async function LeasesSection({ userId }: { userId: string }) {
  const leases = (await allLeases(userId)).slice(0, 5);
  if (!leases.length) return null;
  return (
    <Section title="Lease records" href="/dashboard/leases">
      <ListCard>
        {leases.map((l) => (
          <li key={l.id}>
            <Link href={`/leases/${l.id}`} className={rowLink}>
              <span className="min-w-0">
                <span className="block truncate text-[15px] font-medium text-ink">{l.project?.title ?? "Project"}</span>
                <span className="block text-sm text-muted">
                  With {(l.creator_id === userId ? l.operator?.display_name : l.creator?.display_name) || "the other party"}
                </span>
              </span>
              <LeaseStatusBadge status={l.status} />
            </Link>
          </li>
        ))}
      </ListCard>
    </Section>
  );
}

export async function NotificationsSection({ userId }: { userId: string }) {
  const items = await listRecentNotifications(userId);
  if (!items.length) return null;
  return (
    <Section title="Notifications" href="/notifications">
      <ListCard>
        {items.map((n) => {
          const body = (
            <span className="flex min-w-0 gap-3">
              <span className={cn("mt-2 size-2 shrink-0 rounded-full", n.read_at ? "bg-transparent" : "bg-citrus")} aria-hidden />
              <span className="min-w-0">
                <span className={cn("block truncate text-[15px]", n.read_at ? "text-ink-soft" : "font-medium text-ink")}>
                  {n.title}
                </span>
                <span className="block text-sm text-muted">{formatDateTime(n.created_at)}</span>
              </span>
            </span>
          );
          return (
            <li key={n.id}>
              {n.link ? (
                <Link href={n.link} className={rowLink}>
                  {body}
                </Link>
              ) : (
                <div className="p-4">{body}</div>
              )}
            </li>
          );
        })}
      </ListCard>
    </Section>
  );
}

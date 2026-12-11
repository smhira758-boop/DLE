import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ExternalLink } from "lucide-react";
import { ProjectCard } from "@/components/marketplace/project-card";
import { ProBadge } from "@/components/plans/pro-badge";
import { Avatar } from "@/components/ui/misc";
import { EmptyState } from "@/components/ui/empty-state";
import { formatDate, isDefaultDisplayName } from "@/lib/format";
import { nicheLabel } from "@/lib/niches";
import { getPublicProfile, listPublishedByCreator } from "@/lib/queries/profiles";

export async function generateMetadata({ params }: PageProps<"/u/[handle]">): Promise<Metadata> {
  const { handle } = await params;
  const profile = await getPublicProfile(handle);
  if (!profile) return { title: "Profile not found", robots: { index: false } };
  return {
    title: `${profile.display_name} (@${profile.handle})`,
    description: profile.headline ?? `${profile.display_name} on DLE.`,
    alternates: { canonical: `/u/${profile.handle}` },
    // Members who have not chosen a name yet are not worth indexing.
    robots: isDefaultDisplayName(profile.display_name) ? { index: false } : undefined,
  };
}

/**
 * Public profile. Shows only what get_public_profile() returns: never email, phone,
 * legal name, activity timestamps, suspension state or operator preferences.
 */
export default async function PublicProfilePage({ params }: PageProps<"/u/[handle]">) {
  const { handle } = await params;
  const profile = await getPublicProfile(handle);
  if (!profile) notFound();
  const listings = profile.is_creator ? await listPublishedByCreator(profile) : [];
  const roles = [profile.is_creator ? "Creator" : null, profile.is_operator ? "Operator" : null].filter(Boolean).join(" · ");

  return (
    <div className="container-page pt-10 pb-24 sm:pt-14">
      <header className="flex flex-col gap-6 border-b border-line pb-10 sm:flex-row sm:items-start">
        <Avatar name={profile.display_name} id={profile.id} size="lg" className="size-16 text-xl" />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-[28px] leading-tight font-semibold tracking-tight text-ink sm:text-[32px]">{profile.display_name}</h1>
            {profile.is_pro ? <ProBadge /> : null}
          </div>
          <p className="mt-1 text-[15px] text-muted">
            @{profile.handle}
            {roles ? ` · ${roles}` : ""} · Member since {formatDate(profile.created_at)}
          </p>
          {profile.headline ? <p className="mt-4 text-lg text-ink-soft">{profile.headline}</p> : null}
          {profile.bio ? <p className="mt-4 max-w-2xl text-[15px] leading-relaxed whitespace-pre-line text-ink-soft">{profile.bio}</p> : null}
          <div className="mt-5 flex flex-wrap items-center gap-2">
            {profile.niches.map((n) => (
              <span key={n} className="rounded-full border border-line px-2.5 py-0.5 text-[13px] text-ink-soft">
                {nicheLabel(n)}
              </span>
            ))}
            {profile.website_url && /^https?:\/\//i.test(profile.website_url) ? (
              <a
                href={profile.website_url}
                target="_blank"
                rel="nofollow noopener noreferrer ugc"
                className="inline-flex items-center gap-1 text-[13px] font-medium text-amalfi hover:underline"
              >
                {profile.website_url.replace(/^https?:\/\//i, "").replace(/\/$/, "")} <ExternalLink className="size-3.5" aria-hidden />
              </a>
            ) : null}
          </div>
        </div>
      </header>

      {profile.is_creator ? (
        <section className="mt-10" aria-labelledby="listings-heading">
          <h2 id="listings-heading" className="text-xl font-semibold tracking-tight text-ink">
            Published listings
          </h2>
          {listings.length ? (
            <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {listings.map((l) => (
                <ProjectCard key={l.id} listing={l} />
              ))}
            </div>
          ) : (
            <EmptyState className="mt-6" title="No published listings yet" />
          )}
        </section>
      ) : null}
    </div>
  );
}

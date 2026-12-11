import type { Metadata } from "next";
import { Bookmark } from "lucide-react";
import { LinkButton } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/misc";
import { ProjectCard } from "@/components/marketplace/project-card";
import { SaveButton } from "@/components/project/project-actions";
import { requireUser } from "@/lib/auth/session";
import { listSavedProjects } from "@/lib/queries/dashboard";
import type { LeaseTerms } from "@/types/domain";

export const metadata: Metadata = { title: "Saved projects" };

export default async function SavedProjectsPage() {
  const user = await requireUser("/operator/saved");
  const saved = await listSavedProjects(user.id);
  const visible = saved.filter((s) => s.project);

  return (
    <>
      <PageHeader title="Saved projects" description="Your private shortlist. Creators cannot see who saved their listings." />
      {visible.length ? (
        <ul className="grid gap-5 md:grid-cols-2 2xl:grid-cols-3">
          {visible.map(({ id, project }) => {
            const p = project!;
            const terms = (Array.isArray(p.lease_terms) ? p.lease_terms[0] : p.lease_terms) as LeaseTerms | null;
            const cover = [...(p.project_media ?? [])]
              .sort((a, b) => a.sort_order - b.sort_order)
              .find((m) => m.media_type === "image");
            return (
              <li key={id} className="flex flex-col gap-2">
                {p.status !== "published" ? (
                  <p className="rounded-[10px] bg-mist px-3 py-2 text-xs text-muted">This listing is no longer published.</p>
                ) : null}
                {terms && p.category && p.project_stage ? (
                  <ProjectCard
                    className="flex-1"
                    listing={{
                      ...p,
                      category: p.category,
                      project_stage: p.project_stage,
                      creator_name: "",
                      creator_is_pro: false,
                      pricing_model: terms.pricing_model,
                      amount: terms.amount,
                      currency: terms.currency,
                      payment_interval: terms.payment_interval,
                      revenue_share_percent: terms.revenue_share_percent,
                      available_durations: terms.available_durations,
                      allows_custom_duration: terms.allows_custom_duration,
                      cover_path: cover?.file_path ?? null,
                    }}
                  />
                ) : null}
                <SaveButton projectId={p.id} initialSaved signedIn nextPath="/operator/saved" className="self-start" />
              </li>
            );
          })}
        </ul>
      ) : (
        <EmptyState
          icon={<Bookmark />}
          title="No saved projects"
          description="Save listings from the marketplace to compare them later."
          action={<LinkButton href="/marketplace">Explore projects</LinkButton>}
        />
      )}
    </>
  );
}

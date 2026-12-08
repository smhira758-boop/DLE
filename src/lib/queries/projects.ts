import "server-only";
import { cache } from "react";
import { isSupabaseConfigured } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";
import type {
  Application,
  LeaseTerms,
  Profile,
  Project,
  ProjectEvidence,
  ProjectMedia,
  ProjectMetric,
  ProjectReview,
} from "@/types/domain";

export interface ProjectBundle {
  project: Project;
  media: ProjectMedia[];
  metrics: ProjectMetric[];
  terms: LeaseTerms | null;
  creator: Pick<Profile, "id" | "display_name" | "headline" | "bio" | "website_url" | "created_at"> | null;
  creatorPublishedCount: number;
}

async function loadBundle(supabase: Awaited<ReturnType<typeof createClient>>, project: Project): Promise<ProjectBundle> {
  const [media, metrics, terms, creator, published] = await Promise.all([
    supabase.from("project_media").select("*").eq("project_id", project.id).order("sort_order").order("created_at"),
    supabase.from("project_metrics").select("*").eq("project_id", project.id),
    supabase.from("lease_terms").select("*").eq("project_id", project.id).maybeSingle(),
    supabase
      .from("profiles_public")
      .select("id, display_name, headline, bio, website_url, created_at")
      .eq("id", project.creator_id)
      .maybeSingle(),
    supabase
      .from("projects")
      .select("id", { count: "exact", head: true })
      .eq("creator_id", project.creator_id)
      .eq("status", "published"),
  ]);
  return {
    project,
    media: (media.data ?? []) as ProjectMedia[],
    metrics: (metrics.data ?? []) as ProjectMetric[],
    terms: (terms.data as LeaseTerms | null) ?? null,
    creator: (creator.data as ProjectBundle["creator"]) ?? null,
    creatorPublishedCount: published.count ?? 0,
  };
}

/** Public project page data. RLS returns unpublished projects only to their owner, admins and lease parties. */
export const getProjectBySlug = cache(async (slug: string): Promise<ProjectBundle | null> => {
  if (!isSupabaseConfigured() || !/^[a-z0-9-]{1,120}$/.test(slug)) return null;
  const supabase = await createClient();
  const { data } = await supabase.from("projects").select("*").eq("slug", slug).maybeSingle();
  if (!data) return null;
  return loadBundle(supabase, data as Project);
});

export interface OwnerProjectBundle extends ProjectBundle {
  evidence: ProjectEvidence[];
  reviews: ProjectReview[];
}

/** A creator's own project, including private evidence and moderation history. */
export async function getOwnedProject(projectId: string, userId: string): Promise<OwnerProjectBundle | null> {
  if (!/^[0-9a-f-]{36}$/i.test(projectId)) return null;
  const supabase = await createClient();
  const { data } = await supabase.from("projects").select("*").eq("id", projectId).eq("creator_id", userId).maybeSingle();
  if (!data) return null;
  const [bundle, evidence, reviews] = await Promise.all([
    loadBundle(supabase, data as Project),
    supabase.from("project_evidence").select("*").eq("project_id", projectId).order("created_at"),
    supabase.from("project_reviews").select("*").eq("project_id", projectId).order("created_at", { ascending: false }),
  ]);
  return {
    ...bundle,
    evidence: (evidence.data ?? []) as ProjectEvidence[],
    reviews: (reviews.data ?? []) as ProjectReview[],
  };
}

export interface ViewerContext {
  saved: boolean;
  application: Pick<Application, "id" | "status" | "created_at"> | null;
}

export async function getViewerContext(projectId: string, userId: string | null): Promise<ViewerContext> {
  if (!userId) return { saved: false, application: null };
  const supabase = await createClient();
  const [saved, application] = await Promise.all([
    supabase.from("saved_projects").select("id").eq("project_id", projectId).eq("user_id", userId).maybeSingle(),
    supabase
      .from("applications")
      .select("id, status, created_at")
      .eq("project_id", projectId)
      .eq("operator_id", userId)
      .neq("status", "withdrawn")
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
  ]);
  return {
    saved: Boolean(saved.data),
    application: (application.data as ViewerContext["application"]) ?? null,
  };
}

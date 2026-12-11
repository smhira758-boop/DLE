"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { fail, failFromError, toUserMessage, type ActionState } from "@/lib/actions";
import { getSessionUser } from "@/lib/auth/session";
import { slugify } from "@/lib/format";
import {
  EVIDENCE_BUCKET,
  FILE_RULES,
  MAX_EVIDENCE_FILES,
  MAX_SCREENSHOTS,
  MAX_VIDEOS,
  MEDIA_BUCKET,
  parseObjectPath,
} from "@/lib/storage";
import { createClient } from "@/lib/supabase/server";
import { verifyAndSanitizeUpload } from "@/lib/uploads";
import {
  evidenceRegisterSchema,
  flattenErrors,
  formDataToObject,
  leaseTermsSchema,
  projectBasicsSchema,
  projectMediaSchema,
  projectMetricsSchema,
  projectOperationsSchema,
  uuidSchema,
} from "@/lib/validations";
import type { MediaType, MetricKey } from "@/types/domain";

const EDITABLE = ["draft", "changes_requested"];

async function context() {
  const user = await getSessionUser();
  if (!user) return null;
  return { user, supabase: await createClient() };
}

/** Loads a project the caller owns and checks it can be edited. */
async function editableProject(projectId: string) {
  const id = uuidSchema.safeParse(projectId);
  if (!id.success) return { error: "Invalid project." } as const;
  const ctx = await context();
  if (!ctx) return { error: "Please sign in again." } as const;
  const { data: project } = await ctx.supabase
    .from("projects")
    .select("id, slug, status, creator_id")
    .eq("id", id.data)
    .eq("creator_id", ctx.user.id)
    .maybeSingle();
  if (!project) return { error: "Project not found." } as const;
  if (!EDITABLE.includes(project.status)) {
    return { error: "This listing cannot be edited in its current status. Unpublish or withdraw it first." } as const;
  }
  return { ...ctx, project } as const;
}

function revalidateProject(projectId: string, slug?: string) {
  revalidatePath("/creator");
  revalidatePath("/dashboard");
  revalidatePath("/creator/projects");
  revalidatePath(`/creator/projects/${projectId}`);
  revalidatePath(`/creator/projects/${projectId}/edit`);
  if (slug) revalidatePath(`/projects/${slug}`);
}

// ---------------------------------------------------------------------------
// Step 1 — create / basics
// ---------------------------------------------------------------------------
export async function createProject(formData: FormData): Promise<ActionState> {
  const ctx = await context();
  if (!ctx) return fail("Please sign in again.");
  if (ctx.user.profile?.suspended_at) return fail("This account is suspended.");
  const parsed = projectBasicsSchema.safeParse(formDataToObject(formData));
  if (!parsed.success) return fail("Please check the highlighted fields.", flattenErrors(parsed.error));

  const base = slugify(parsed.data.title) || "project";
  const slug = `${base}-${crypto.randomUUID().slice(0, 6)}`;
  const { data, error } = await ctx.supabase
    .from("projects")
    .insert({ ...parsed.data, slug, creator_id: ctx.user.id })
    .select("id")
    .single();
  if (error || !data) return fail(toUserMessage(error));

  revalidatePath("/creator");
  revalidatePath("/dashboard");
  revalidatePath("/creator/projects");
  redirect(`/creator/projects/${data.id}/edit?step=media`);
}

export async function saveBasics(projectId: string, formData: FormData): Promise<ActionState> {
  const ctx = await editableProject(projectId);
  if ("error" in ctx) return fail(ctx.error!);
  const parsed = projectBasicsSchema.safeParse(formDataToObject(formData));
  if (!parsed.success) return fail("Please check the highlighted fields.", flattenErrors(parsed.error));
  const { error } = await ctx.supabase.from("projects").update(parsed.data).eq("id", ctx.project.id);
  if (error) return fail(toUserMessage(error));
  revalidateProject(ctx.project.id, ctx.project.slug);
  redirect(`/creator/projects/${ctx.project.id}/edit?step=media`);
}

// ---------------------------------------------------------------------------
// Step 2 — media
// ---------------------------------------------------------------------------
export async function saveDemo(projectId: string, formData: FormData): Promise<ActionState> {
  const ctx = await editableProject(projectId);
  if ("error" in ctx) return fail(ctx.error!);
  const parsed = projectMediaSchema.safeParse(formDataToObject(formData));
  if (!parsed.success) return fail("Please check the highlighted fields.", flattenErrors(parsed.error));
  const { error } = await ctx.supabase.from("projects").update(parsed.data).eq("id", ctx.project.id);
  if (error) return fail(toUserMessage(error));
  revalidateProject(ctx.project.id, ctx.project.slug);
  redirect(`/creator/projects/${ctx.project.id}/edit?step=operations`);
}

/** Confirms an object the browser uploaded exists, belongs to this user/project and matches the file rules. */
async function verifyUploadedObject(
  supabase: Awaited<ReturnType<typeof createClient>>,
  bucket: string,
  path: string,
  userId: string,
  projectId: string,
  allowed: readonly string[],
  maxBytes: number,
) {
  const parts = parseObjectPath(path);
  if (!parts || parts.userId !== userId.toLowerCase() || parts.projectId !== projectId.toLowerCase()) {
    return "The uploaded file path is not valid.";
  }
  const folder = `${parts.userId}/${parts.projectId}`;
  const { data, error } = await supabase.storage.from(bucket).list(folder, { search: parts.fileName, limit: 5 });
  if (error) return "We could not verify the upload. Please try again.";
  const object = data?.find((o) => o.name === parts.fileName);
  if (!object) return "The upload could not be found. Please try again.";
  const meta = (object.metadata ?? {}) as { mimetype?: string; size?: number };
  if (meta.mimetype && !allowed.includes(meta.mimetype)) return "That file type is not allowed.";
  if (typeof meta.size === "number" && meta.size > maxBytes) return "That file is too large.";
  // Check the real file type from its first bytes and strip image metadata (EXIF, GPS).
  return verifyAndSanitizeUpload(supabase, bucket, path, allowed);
}

export async function registerMedia(projectId: string, path: string, mediaType: MediaType): Promise<ActionState> {
  const ctx = await editableProject(projectId);
  if ("error" in ctx) return fail(ctx.error!);
  if (mediaType !== "image" && mediaType !== "video") return fail("Invalid media type.");

  const { data: existing } = await ctx.supabase
    .from("project_media")
    .select("id, media_type, sort_order")
    .eq("project_id", ctx.project.id);
  const ofType = (existing ?? []).filter((m: { media_type: string }) => m.media_type === mediaType).length;
  if (mediaType === "image" && ofType >= MAX_SCREENSHOTS)
    return fail(`You can add up to ${MAX_SCREENSHOTS} screenshots.`);
  if (mediaType === "video" && ofType >= MAX_VIDEOS)
    return fail("You can add one demo video. Remove the current one first.");

  const rule = FILE_RULES[mediaType];
  const problem = await verifyUploadedObject(
    ctx.supabase,
    MEDIA_BUCKET,
    path,
    ctx.user.id,
    ctx.project.id,
    rule.mime,
    rule.maxBytes,
  );
  if (problem) {
    await ctx.supabase.storage.from(MEDIA_BUCKET).remove([path]);
    return fail(problem);
  }

  const nextOrder = Math.max(0, ...(existing ?? []).map((m: { sort_order: number }) => m.sort_order)) + 10;
  const { error } = await ctx.supabase
    .from("project_media")
    .insert({ project_id: ctx.project.id, file_path: path, media_type: mediaType, sort_order: nextOrder });
  if (error) {
    await ctx.supabase.storage.from(MEDIA_BUCKET).remove([path]);
    return fail(toUserMessage(error));
  }
  revalidateProject(ctx.project.id, ctx.project.slug);
  return { ok: true, message: mediaType === "image" ? "Screenshot added" : "Demo video added" };
}

export async function removeMedia(projectId: string, mediaId: string): Promise<ActionState> {
  const ctx = await editableProject(projectId);
  if ("error" in ctx) return fail(ctx.error!);
  const id = uuidSchema.safeParse(mediaId);
  if (!id.success) return fail("Invalid file.");
  const { data: row } = await ctx.supabase
    .from("project_media")
    .select("id, file_path")
    .eq("id", id.data)
    .eq("project_id", ctx.project.id)
    .maybeSingle();
  if (!row) return fail("File not found.");
  const { error } = await ctx.supabase.from("project_media").delete().eq("id", row.id);
  if (error) return fail(toUserMessage(error));
  await ctx.supabase.storage.from(MEDIA_BUCKET).remove([row.file_path]);
  revalidateProject(ctx.project.id, ctx.project.slug);
  return { ok: true, message: "Removed" };
}

export async function makeCover(projectId: string, mediaId: string): Promise<ActionState> {
  const ctx = await editableProject(projectId);
  if ("error" in ctx) return fail(ctx.error!);
  const id = uuidSchema.safeParse(mediaId);
  if (!id.success) return fail("Invalid file.");
  const { data: rows } = await ctx.supabase.from("project_media").select("sort_order").eq("project_id", ctx.project.id);
  const min = Math.min(0, ...(rows ?? []).map((r: { sort_order: number }) => r.sort_order));
  const { error } = await ctx.supabase
    .from("project_media")
    .update({ sort_order: min - 10 })
    .eq("id", id.data)
    .eq("project_id", ctx.project.id);
  if (error) return fail(toUserMessage(error));
  revalidateProject(ctx.project.id, ctx.project.slug);
  return { ok: true, message: "Cover image updated" };
}

// ---------------------------------------------------------------------------
// Step 3 — operations
// ---------------------------------------------------------------------------
export async function saveOperations(projectId: string, formData: FormData): Promise<ActionState> {
  const ctx = await editableProject(projectId);
  if ("error" in ctx) return fail(ctx.error!);
  const parsed = projectOperationsSchema.safeParse(formDataToObject(formData));
  if (!parsed.success) return fail("Please check the highlighted fields.", flattenErrors(parsed.error));
  const { error } = await ctx.supabase.from("projects").update(parsed.data).eq("id", ctx.project.id);
  if (error) return fail(toUserMessage(error));
  revalidateProject(ctx.project.id, ctx.project.slug);
  redirect(`/creator/projects/${ctx.project.id}/edit?step=performance`);
}

// ---------------------------------------------------------------------------
// Step 4 — performance (optional, always creator reported)
// ---------------------------------------------------------------------------
export async function saveMetrics(projectId: string, formData: FormData): Promise<ActionState> {
  const ctx = await editableProject(projectId);
  if ("error" in ctx) return fail(ctx.error!);
  const parsed = projectMetricsSchema.safeParse(formDataToObject(formData));
  if (!parsed.success) return fail("Please check the highlighted fields.", flattenErrors(parsed.error));

  const keys: MetricKey[] = ["users", "monthly_visitors", "monthly_revenue", "monthly_expenses"];
  const money: MetricKey[] = ["monthly_revenue", "monthly_expenses"];
  const upserts = keys.flatMap((k) => {
    const value = parsed.data[k];
    return value === null
      ? []
      : [
          {
            project_id: ctx.project.id,
            metric: k,
            value,
            currency: money.includes(k) ? parsed.data.currency : null,
            period_note: parsed.data.period_note,
          },
        ];
  });
  const removals = keys.filter((k) => parsed.data[k] === null);

  if (upserts.length) {
    const { error } = await ctx.supabase.from("project_metrics").upsert(upserts, { onConflict: "project_id,metric" });
    if (error) return fail(toUserMessage(error));
  }
  if (removals.length) {
    const { error } = await ctx.supabase
      .from("project_metrics")
      .delete()
      .eq("project_id", ctx.project.id)
      .in("metric", removals);
    if (error) return fail(toUserMessage(error));
  }
  revalidateProject(ctx.project.id, ctx.project.slug);
  redirect(`/creator/projects/${ctx.project.id}/edit?step=evidence`);
}

// ---------------------------------------------------------------------------
// Step 5 — private ownership evidence
// ---------------------------------------------------------------------------
export async function registerEvidence(
  projectId: string,
  path: string,
  fileName: string,
  formData: FormData,
): Promise<ActionState> {
  const ctx = await editableProject(projectId);
  if ("error" in ctx) return fail(ctx.error!);
  const parsed = evidenceRegisterSchema.safeParse(formDataToObject(formData));
  if (!parsed.success) {
    await ctx.supabase.storage.from(EVIDENCE_BUCKET).remove([path]);
    return fail("Please check the highlighted fields.", flattenErrors(parsed.error));
  }

  const { count } = await ctx.supabase
    .from("project_evidence")
    .select("id", { count: "exact", head: true })
    .eq("project_id", ctx.project.id);
  if ((count ?? 0) >= MAX_EVIDENCE_FILES) {
    await ctx.supabase.storage.from(EVIDENCE_BUCKET).remove([path]);
    return fail(`You can add up to ${MAX_EVIDENCE_FILES} evidence files.`);
  }

  const rule = FILE_RULES.evidence;
  const problem = await verifyUploadedObject(
    ctx.supabase,
    EVIDENCE_BUCKET,
    path,
    ctx.user.id,
    ctx.project.id,
    rule.mime,
    rule.maxBytes,
  );
  if (problem) {
    await ctx.supabase.storage.from(EVIDENCE_BUCKET).remove([path]);
    return fail(problem);
  }

  const { error } = await ctx.supabase.from("project_evidence").insert({
    project_id: ctx.project.id,
    storage_path: path,
    file_name: fileName.replace(/[^\w.\- ()]/g, "_").slice(0, 200) || "evidence",
    evidence_type: parsed.data.evidence_type,
    description: parsed.data.description,
  });
  if (error) {
    await ctx.supabase.storage.from(EVIDENCE_BUCKET).remove([path]);
    return fail(toUserMessage(error));
  }
  revalidateProject(ctx.project.id);
  return { ok: true, message: "Evidence uploaded privately" };
}

export async function removeEvidence(projectId: string, evidenceId: string): Promise<ActionState> {
  const ctx = await editableProject(projectId);
  if ("error" in ctx) return fail(ctx.error!);
  const id = uuidSchema.safeParse(evidenceId);
  if (!id.success) return fail("Invalid file.");
  const { data: row } = await ctx.supabase
    .from("project_evidence")
    .select("id, storage_path, review_status")
    .eq("id", id.data)
    .eq("project_id", ctx.project.id)
    .maybeSingle();
  if (!row) return fail("File not found.");
  if (row.review_status !== "pending") return fail("Reviewed evidence cannot be removed.");
  const { error } = await ctx.supabase.from("project_evidence").delete().eq("id", row.id);
  if (error) return fail(toUserMessage(error));
  await ctx.supabase.storage.from(EVIDENCE_BUCKET).remove([row.storage_path]);
  revalidateProject(ctx.project.id);
  return { ok: true, message: "Evidence removed" };
}

export async function continueFromEvidence(projectId: string): Promise<ActionState> {
  const ctx = await editableProject(projectId);
  if ("error" in ctx) return fail(ctx.error!);
  redirect(`/creator/projects/${ctx.project.id}/edit?step=terms`);
}

// ---------------------------------------------------------------------------
// Step 6 — lease terms
// ---------------------------------------------------------------------------
export async function saveLeaseTerms(projectId: string, formData: FormData): Promise<ActionState> {
  const ctx = await editableProject(projectId);
  if ("error" in ctx) return fail(ctx.error!);
  const parsed = leaseTermsSchema.safeParse(formDataToObject(formData));
  if (!parsed.success) return fail("Please check the highlighted fields.", flattenErrors(parsed.error));
  const { error } = await ctx.supabase
    .from("lease_terms")
    .upsert({ project_id: ctx.project.id, ...parsed.data }, { onConflict: "project_id" });
  if (error) return fail(toUserMessage(error));
  revalidateProject(ctx.project.id, ctx.project.slug);
  redirect(`/creator/projects/${ctx.project.id}/edit?step=review`);
}

// ---------------------------------------------------------------------------
// Submission & visibility
// ---------------------------------------------------------------------------
export async function submitForReview(projectId: string): Promise<ActionState> {
  const id = uuidSchema.safeParse(projectId);
  if (!id.success) return fail("Invalid project.");
  const ctx = await context();
  if (!ctx) return fail("Please sign in again.");
  const { error } = await ctx.supabase.rpc("submit_project_for_review", { p_project_id: id.data });
  if (error) return failFromError(error);
  revalidateProject(id.data);
  redirect(`/creator/projects/${id.data}?submitted=1`);
}

export async function setVisibility(
  projectId: string,
  action: "pause" | "resume" | "unpublish" | "withdraw",
): Promise<ActionState> {
  const id = uuidSchema.safeParse(projectId);
  if (!id.success) return fail("Invalid project.");
  if (!["pause", "resume", "unpublish", "withdraw"].includes(action)) return fail("Invalid action.");
  const ctx = await context();
  if (!ctx) return fail("Please sign in again.");
  const { data: project } = await ctx.supabase.from("projects").select("slug").eq("id", id.data).maybeSingle();
  const { error } = await ctx.supabase.rpc("set_project_visibility", { p_project_id: id.data, p_action: action });
  if (error) return failFromError(error);
  revalidateProject(id.data, project?.slug);
  revalidatePath("/marketplace");
  const messages = {
    pause: "Listing paused. It is hidden from the marketplace.",
    resume: "Listing is visible again.",
    unpublish: "Listing moved back to draft. Resubmit it for review when you are ready.",
    withdraw: "Submission withdrawn. The listing is a draft again.",
  };
  return { ok: true, message: messages[action] };
}

export async function deleteDraft(projectId: string): Promise<ActionState> {
  const id = uuidSchema.safeParse(projectId);
  if (!id.success) return fail("Invalid project.");
  const ctx = await context();
  if (!ctx) return fail("Please sign in again.");
  const [{ data: media }, { data: evidence }] = await Promise.all([
    ctx.supabase.from("project_media").select("file_path").eq("project_id", id.data),
    ctx.supabase.from("project_evidence").select("storage_path").eq("project_id", id.data),
  ]);
  const { error, count } = await ctx.supabase
    .from("projects")
    .delete({ count: "exact" })
    .eq("id", id.data)
    .eq("creator_id", ctx.user.id)
    .eq("status", "draft");
  if (error) return fail(toUserMessage(error));
  if (!count) return fail("Only drafts that were never submitted can be deleted.");
  // Storage rows are not cascaded by the database; clean them up best-effort.
  const mediaPaths = (media ?? []).map((m: { file_path: string }) => m.file_path);
  const evidencePaths = (evidence ?? []).map((e: { storage_path: string }) => e.storage_path);
  if (mediaPaths.length) await ctx.supabase.storage.from(MEDIA_BUCKET).remove(mediaPaths);
  if (evidencePaths.length) await ctx.supabase.storage.from(EVIDENCE_BUCKET).remove(evidencePaths);
  revalidatePath("/creator");
  revalidatePath("/dashboard");
  revalidatePath("/creator/projects");
  redirect("/creator/projects");
}

// ---------------------------------------------------------------------------
// Applications received
// ---------------------------------------------------------------------------
export async function acceptApplication(applicationId: string): Promise<ActionState<{ leaseId: string }>> {
  const id = uuidSchema.safeParse(applicationId);
  if (!id.success) return fail("Invalid application.");
  const ctx = await context();
  if (!ctx) return fail("Please sign in again.");
  const { data, error } = await ctx.supabase.rpc("accept_application", { p_application_id: id.data });
  if (error) return fail(toUserMessage(error));
  revalidatePath("/creator");
  revalidatePath("/dashboard");
  revalidatePath("/creator/applications");
  revalidatePath("/dashboard/leases");
  redirect(`/leases/${data as string}?created=1`);
}

export async function declineApplication(applicationId: string, note: string): Promise<ActionState> {
  const id = uuidSchema.safeParse(applicationId);
  if (!id.success) return fail("Invalid application.");
  const ctx = await context();
  if (!ctx) return fail("Please sign in again.");
  const { error } = await ctx.supabase.rpc("decline_application", {
    p_application_id: id.data,
    p_note: note?.slice(0, 1500) || null,
  });
  if (error) return fail(toUserMessage(error));
  revalidatePath("/creator");
  revalidatePath("/dashboard");
  revalidatePath("/creator/applications");
  return { ok: true, message: "Application declined. The operator has been notified." };
}

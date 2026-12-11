"use server";

import { revalidatePath } from "next/cache";
import { fail, failFromError, needsPlan, toUserMessage, type ActionState } from "@/lib/actions";
import { atLeast } from "@/lib/plans";
import { getPlan } from "@/lib/queries/plan";
import { getSessionUser } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { applicationSchema, flattenErrors, formDataToObject, reportSchema, uuidSchema } from "@/lib/validations";

const NOT_SIGNED_IN = "Please sign in to continue.";

export async function toggleSavedProject(projectId: string): Promise<ActionState<{ saved: boolean }>> {
  const id = uuidSchema.safeParse(projectId);
  if (!id.success) return fail("Invalid project.");
  const user = await getSessionUser();
  if (!user) return fail(NOT_SIGNED_IN);

  const supabase = await createClient();
  const { data: existing } = await supabase
    .from("saved_projects")
    .select("id")
    .eq("user_id", user.id)
    .eq("project_id", id.data)
    .maybeSingle();

  if (existing) {
    const { error } = await supabase.from("saved_projects").delete().eq("id", existing.id);
    if (error) return fail(toUserMessage(error));
    revalidatePath("/operator/saved");
    revalidatePath("/operator");
    revalidatePath("/dashboard");
    return { ok: true, message: "Removed from saved projects", data: { saved: false } };
  }

  const { error } = await supabase.from("saved_projects").insert({ user_id: user.id, project_id: id.data });
  if (error && error.code !== "23505") return fail(toUserMessage(error));
  revalidatePath("/operator/saved");
  revalidatePath("/operator");
  revalidatePath("/dashboard");
  return { ok: true, message: "Saved to your shortlist", data: { saved: true } };
}

export async function submitApplication(
  projectId: string,
  formData: FormData,
): Promise<ActionState<{ applicationId: string }>> {
  const id = uuidSchema.safeParse(projectId);
  if (!id.success) return fail("Invalid project.");
  const user = await getSessionUser();
  if (!user) return fail(NOT_SIGNED_IN);
  if (user.profile?.suspended_at) return fail("This account is suspended.");
  const { plan } = await getPlan();
  if (!atLeast(plan, "basic")) return needsPlan("basic");

  const parsed = applicationSchema.safeParse(formDataToObject(formData));
  if (!parsed.success) return fail("Please check the highlighted fields.", flattenErrors(parsed.error));

  const supabase = await createClient();
  const { data: project } = await supabase
    .from("projects")
    .select("id, slug, creator_id, status")
    .eq("id", id.data)
    .maybeSingle();
  if (!project || project.status !== "published") return fail("This project is not accepting applications.");
  if (project.creator_id === user.id) return fail("You cannot apply to operate your own project.");

  // Insert without RETURNING; the applicant can read their row, but keep the
  // write minimal and look the id up afterwards.
  const { error } = await supabase.from("applications").insert({
    project_id: id.data,
    operator_id: user.id,
    ...parsed.data,
  });
  if (error) return failFromError(error, { plan: "basic", viewerHasIt: atLeast(plan, "basic") });

  const { data: created } = await supabase
    .from("applications")
    .select("id")
    .eq("project_id", id.data)
    .eq("operator_id", user.id)
    .eq("status", "pending")
    .maybeSingle();

  revalidatePath("/operator");
  revalidatePath("/dashboard");
  revalidatePath("/operator/applications");
  revalidatePath(`/projects/${project.slug}`);
  return { ok: true, message: "Application sent to the creator", data: { applicationId: created?.id ?? "" } };
}

export async function withdrawApplication(applicationId: string): Promise<ActionState> {
  const id = uuidSchema.safeParse(applicationId);
  if (!id.success) return fail("Invalid application.");
  const supabase = await createClient();
  const { error } = await supabase.rpc("withdraw_application", { p_application_id: id.data });
  if (error) return fail(toUserMessage(error));
  revalidatePath("/operator");
  revalidatePath("/dashboard");
  revalidatePath("/operator/applications");
  return { ok: true, message: "Application withdrawn" };
}

export async function submitReport(projectId: string, formData: FormData): Promise<ActionState> {
  const id = uuidSchema.safeParse(projectId);
  if (!id.success) return fail("Invalid project.");
  const user = await getSessionUser();
  if (!user) return fail(NOT_SIGNED_IN);

  const parsed = reportSchema.safeParse(formDataToObject(formData));
  if (!parsed.success) return fail("Please check the highlighted fields.", flattenErrors(parsed.error));

  const supabase = await createClient();
  // No RETURNING: reporters cannot read reports (admins only).
  const { error } = await supabase
    .from("reports")
    .insert({ reporter_id: user.id, project_id: id.data, ...parsed.data });
  if (error) return fail(toUserMessage(error));
  return { ok: true, message: "Thank you. The moderation team will review this listing." };
}

"use server";

import { revalidatePath } from "next/cache";
import { fail, toUserMessage, type ActionState } from "@/lib/actions";
import { getSessionUser } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { formDataToObject, uuidSchema } from "@/lib/validations";
import type { MetricEvidence, ReportStatus, ReviewStatus } from "@/types/domain";

/** Server-side admin gate. The database functions check the allowlist again. */
async function adminClient() {
  const user = await getSessionUser();
  if (!user?.isAdmin) return null;
  return createClient();
}

const PROJECT_ACTIONS = ["approve", "request_changes", "reject", "pause", "unpause", "archive"] as const;
type ProjectAction = (typeof PROJECT_ACTIONS)[number];

export async function moderateProject(projectId: string, action: ProjectAction, note: string): Promise<ActionState> {
  if (!uuidSchema.safeParse(projectId).success || !PROJECT_ACTIONS.includes(action)) return fail("Invalid request.");
  const supabase = await adminClient();
  if (!supabase) return fail("Administrator access required.");
  const { data: project } = await supabase.from("projects").select("slug").eq("id", projectId).maybeSingle();
  const { error } = await supabase.rpc("admin_review_project", {
    p_project_id: projectId,
    p_action: action,
    p_note: note?.slice(0, 2000) || null,
  });
  if (error) return fail(toUserMessage(error));
  revalidatePath("/admin");
  revalidatePath("/admin/projects");
  revalidatePath(`/admin/projects/${projectId}`);
  revalidatePath("/marketplace");
  revalidatePath("/");
  if (project?.slug) revalidatePath(`/projects/${project.slug}`);
  const messages: Record<ProjectAction, string> = {
    approve: "Listing approved and published",
    request_changes: "Changes requested. The creator has been notified.",
    reject: "Listing rejected. The creator has been notified.",
    pause: "Listing paused",
    unpause: "Listing visible again",
    archive: "Listing archived",
  };
  return { ok: true, message: messages[action] };
}

export async function reviewEvidence(projectId: string, evidenceId: string, status: ReviewStatus, note: string): Promise<ActionState> {
  if (!uuidSchema.safeParse(evidenceId).success || !["pending", "reviewed", "rejected"].includes(status)) {
    return fail("Invalid request.");
  }
  const supabase = await adminClient();
  if (!supabase) return fail("Administrator access required.");
  const { error } = await supabase.rpc("admin_review_evidence", {
    p_evidence_id: evidenceId,
    p_status: status,
    p_note: note?.slice(0, 2000) || null,
  });
  if (error) return fail(toUserMessage(error));
  revalidatePath(`/admin/projects/${projectId}`);
  return { ok: true, message: status === "reviewed" ? "Evidence marked as reviewed" : status === "rejected" ? "Evidence marked as not accepted" : "Evidence reset to pending" };
}

export async function setMetricEvidence(projectId: string, metricId: string, status: MetricEvidence): Promise<ActionState> {
  if (!uuidSchema.safeParse(metricId).success || !["creator_reported", "evidence_reviewed"].includes(status)) {
    return fail("Invalid request.");
  }
  const supabase = await adminClient();
  if (!supabase) return fail("Administrator access required.");
  const { error } = await supabase.rpc("admin_set_metric_evidence", { p_metric_id: metricId, p_status: status });
  if (error) return fail(toUserMessage(error));
  revalidatePath(`/admin/projects/${projectId}`);
  return { ok: true, message: status === "evidence_reviewed" ? "Figure marked as evidence reviewed" : "Figure marked as creator reported" };
}

export async function updateReport(reportId: string, formData: FormData): Promise<ActionState> {
  if (!uuidSchema.safeParse(reportId).success) return fail("Invalid report.");
  const values = formDataToObject(formData);
  const status = String(values.status ?? "") as ReportStatus;
  if (!["open", "reviewing", "resolved", "dismissed"].includes(status)) return fail("Choose a status.", { status: "Choose a status" });
  const notes = String(values.admin_notes ?? "").slice(0, 4000);
  const supabase = await adminClient();
  if (!supabase) return fail("Administrator access required.");
  const { error } = await supabase.rpc("admin_update_report", { p_report_id: reportId, p_status: status, p_admin_notes: notes || null });
  if (error) return fail(toUserMessage(error));
  revalidatePath("/admin");
  revalidatePath("/admin/reports");
  return { ok: true, message: "Report updated" };
}

export async function setUserSuspension(userId: string, suspend: boolean, reason: string): Promise<ActionState> {
  if (!uuidSchema.safeParse(userId).success) return fail("Invalid user.");
  const supabase = await adminClient();
  if (!supabase) return fail("Administrator access required.");
  const { error } = await supabase.rpc("admin_set_user_suspension", {
    p_user_id: userId,
    p_suspend: suspend,
    p_reason: reason?.slice(0, 1000) || null,
  });
  if (error) return fail(toUserMessage(error));
  revalidatePath("/admin/users");
  revalidatePath("/admin/projects");
  revalidatePath("/marketplace");
  return { ok: true, message: suspend ? "Account suspended and live listings paused" : "Account reinstated" };
}

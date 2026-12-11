"use server";

import { revalidatePath } from "next/cache";
import { fail, toUserMessage, type ActionState } from "@/lib/actions";
import { getSessionUser } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { adminSetPlanSchema, flattenErrors, formDataToObject, planRequestSchema, uuidSchema } from "@/lib/validations";

/** A member asks for Basic or Pro while online payment is not live. */
export async function requestPlan(formData: FormData): Promise<ActionState> {
  const user = await getSessionUser();
  if (!user) return fail("Please sign in again.");
  const parsed = planRequestSchema.safeParse(formDataToObject(formData));
  if (!parsed.success) return fail("Please check the highlighted fields.", flattenErrors(parsed.error));

  const supabase = await createClient();
  // user_id defaults to auth.uid() in the database; the client never chooses it.
  const { error } = await supabase.from("plan_requests").insert({ plan: parsed.data.plan, message: parsed.data.message });
  if (error) {
    if (error.code === "23505") return fail("You already have an open request for this plan. We will be in touch.");
    return fail(toUserMessage(error));
  }
  revalidatePath("/admin/plans");
  return { ok: true, message: "Request sent. An administrator will switch your plan on and notify you." };
}

/** Admin: grant or change a member's plan by hand (the database checks admin rights). */
export async function adminSetPlan(formData: FormData): Promise<ActionState> {
  const user = await getSessionUser();
  if (!user?.isAdmin) return fail("You do not have permission to do that.");
  const parsed = adminSetPlanSchema.safeParse(formDataToObject(formData));
  if (!parsed.success) return fail("Please check the highlighted fields.", flattenErrors(parsed.error));

  const supabase = await createClient();
  const { error } = await supabase.rpc("admin_set_plan", {
    p_user_id: parsed.data.user_id,
    p_plan: parsed.data.plan,
    p_months: parsed.data.plan === "free" ? 0 : parsed.data.months!,
    p_note: parsed.data.note ?? undefined,
  });
  if (error) return fail(toUserMessage(error));
  revalidatePath("/admin/plans");
  revalidatePath("/pricing");
  return { ok: true, message: parsed.data.plan === "free" ? "Plan set to Free" : `${parsed.data.plan === "pro" ? "Pro" : "Basic"} granted` };
}

export async function adminClosePlanRequest(requestId: string): Promise<ActionState> {
  const id = uuidSchema.safeParse(requestId);
  if (!id.success) return fail("Invalid request.");
  const supabase = await createClient();
  const { error } = await supabase.rpc("admin_close_plan_request", { p_request_id: id.data });
  if (error) return fail(toUserMessage(error));
  revalidatePath("/admin/plans");
  return { ok: true, message: "Request closed" };
}

"use server";

import { revalidatePath } from "next/cache";
import { fail, toUserMessage, type ActionState } from "@/lib/actions";
import { getSessionUser } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import {
  flattenErrors,
  formDataToObject,
  handoverItemSchema,
  leaseDatesSchema,
  leaseNoteSchema,
  leaseTermsUpdateSchema,
  uuidSchema,
} from "@/lib/validations";
import type { LeaseStatus } from "@/types/domain";

async function client() {
  const user = await getSessionUser();
  if (!user) return null;
  return createClient();
}

function refresh(leaseId: string) {
  revalidatePath(`/leases/${leaseId}`);
  revalidatePath("/creator/leases");
  revalidatePath("/operator/leases");
  revalidatePath("/creator");
  revalidatePath("/operator");
}

function validId(id: string) {
  return uuidSchema.safeParse(id).success;
}

export async function updateLeaseTerms(leaseId: string, formData: FormData): Promise<ActionState> {
  if (!validId(leaseId)) return fail("Invalid lease.");
  const parsed = leaseTermsUpdateSchema.safeParse(formDataToObject(formData));
  if (!parsed.success) return fail("Please check the highlighted fields.", flattenErrors(parsed.error));
  const supabase = await client();
  if (!supabase) return fail("Please sign in again.");

  const t = parsed.data;
  const terms = {
    ...t,
    amount: t.pricing_model === "revenue_share" ? null : t.amount,
    payment_interval: t.pricing_model === "revenue_share" ? null : t.payment_interval,
    revenue_share_percent: t.pricing_model === "fixed" ? null : t.revenue_share_percent,
    revenue_definition: t.pricing_model === "fixed" ? null : t.revenue_definition,
  };
  const { data, error } = await supabase.rpc("update_lease_terms", { p_lease_id: leaseId, p_terms: terms });
  if (error) return fail(toUserMessage(error));
  refresh(leaseId);
  return { ok: true, message: `Terms record saved as version ${data}. Both parties need to acknowledge it.` };
}

export async function acknowledgeLeaseTerms(leaseId: string, version: number): Promise<ActionState> {
  if (!validId(leaseId) || !Number.isInteger(version)) return fail("Invalid request.");
  const supabase = await client();
  if (!supabase) return fail("Please sign in again.");
  const { data, error } = await supabase.rpc("acknowledge_lease_terms", { p_lease_id: leaseId, p_version: version });
  if (error) return fail(toUserMessage(error));
  refresh(leaseId);
  return {
    ok: true,
    message: data === "acknowledged" ? "Both parties have now acknowledged this terms record." : "Acknowledged. Waiting for the other party.",
  };
}

export async function updateLeaseDates(leaseId: string, formData: FormData): Promise<ActionState> {
  if (!validId(leaseId)) return fail("Invalid lease.");
  const parsed = leaseDatesSchema.safeParse(formDataToObject(formData));
  if (!parsed.success) return fail("Please check the dates.", flattenErrors(parsed.error));
  const supabase = await client();
  if (!supabase) return fail("Please sign in again.");
  const { error } = await supabase.rpc("update_lease_dates", {
    p_lease_id: leaseId,
    p_start: parsed.data.start_date,
    p_end: parsed.data.end_date,
  });
  if (error) return fail(toUserMessage(error));
  refresh(leaseId);
  return { ok: true, message: "Intended dates updated" };
}

const STATUSES: LeaseStatus[] = ["handover", "active", "completed", "terminated", "cancelled"];

export async function updateLeaseStatus(leaseId: string, status: LeaseStatus, note: string): Promise<ActionState> {
  if (!validId(leaseId) || !STATUSES.includes(status)) return fail("Invalid request.");
  const supabase = await client();
  if (!supabase) return fail("Please sign in again.");
  const { error } = await supabase.rpc("update_lease_status", {
    p_lease_id: leaseId,
    p_status: status,
    p_note: note?.slice(0, 1000) || null,
  });
  if (error) return fail(toUserMessage(error));
  refresh(leaseId);
  return { ok: true, message: "Lease status updated" };
}

export async function setHandoverItem(leaseId: string, itemId: string, completed: boolean, notes: string | null): Promise<ActionState> {
  if (!validId(leaseId) || !validId(itemId)) return fail("Invalid request.");
  const supabase = await client();
  if (!supabase) return fail("Please sign in again.");
  const { error } = await supabase.rpc("set_handover_item", {
    p_item_id: itemId,
    p_completed: completed,
    p_notes: notes === null ? null : notes.slice(0, 2000),
  });
  if (error) return fail(toUserMessage(error));
  refresh(leaseId);
  return { ok: true, message: completed ? "Marked complete" : notes !== null ? "Notes saved" : "Reopened" };
}

export async function addHandoverItem(leaseId: string, formData: FormData): Promise<ActionState> {
  if (!validId(leaseId)) return fail("Invalid lease.");
  const parsed = handoverItemSchema.safeParse(formDataToObject(formData));
  if (!parsed.success) return fail("Please check the highlighted fields.", flattenErrors(parsed.error));
  const supabase = await client();
  if (!supabase) return fail("Please sign in again.");
  const { error } = await supabase.rpc("add_handover_item", {
    p_lease_id: leaseId,
    p_title: parsed.data.title,
    p_description: parsed.data.description,
  });
  if (error) return fail(toUserMessage(error));
  refresh(leaseId);
  return { ok: true, message: "Checklist item added" };
}

export async function addLeaseNote(leaseId: string, formData: FormData): Promise<ActionState> {
  if (!validId(leaseId)) return fail("Invalid lease.");
  const parsed = leaseNoteSchema.safeParse(formDataToObject(formData));
  if (!parsed.success) return fail("Please check the highlighted fields.", flattenErrors(parsed.error));
  const supabase = await client();
  if (!supabase) return fail("Please sign in again.");
  const { error } = await supabase.rpc("add_lease_note", { p_lease_id: leaseId, p_note: parsed.data.note });
  if (error) return fail(toUserMessage(error));
  refresh(leaseId);
  return { ok: true, message: "Note added to the timeline" };
}

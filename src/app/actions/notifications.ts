"use server";

import { revalidatePath } from "next/cache";
import { fail, toUserMessage, type ActionState } from "@/lib/actions";
import { getSessionUser } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { uuidSchema } from "@/lib/validations";

export async function markNotificationsRead(ids: string[] | null): Promise<ActionState> {
  const user = await getSessionUser();
  if (!user) return fail("Please sign in again.");
  if (ids && !ids.every((id) => uuidSchema.safeParse(id).success)) return fail("Invalid request.");
  const supabase = await createClient();
  const { error } = await supabase.rpc("mark_notifications_read", { p_ids: ids });
  if (error) return fail(toUserMessage(error));
  revalidatePath("/", "layout");
  return { ok: true, message: ids ? "Marked as read" : "All notifications marked as read" };
}

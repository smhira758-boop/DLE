"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { siteConfig } from "@/config/site";
import { fail, toUserMessage, type ActionState } from "@/lib/actions";
import { isSupabaseConfigured } from "@/lib/env";
import { safeNextPath } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import type { User } from "@supabase/supabase-js";
import { homePathFor, isAdminFromAppMetadata } from "@/lib/auth/home";
import {
  emailSchema,
  flattenErrors,
  formDataToObject,
  newPasswordSchema,
  onboardingSchema,
  operatorPrefsSchema,
  privateProfileSchema,
  profileSchema,
  signInSchema,
  signUpSchema,
} from "@/lib/validations";

const NOT_CONFIGURED = "Accounts are not available yet: the database connection has not been configured.";

async function origin() {
  const h = await headers();
  return h.get("origin") || siteConfig.url;
}

async function homeFor(user: User) {
  const supabase = await createClient();
  const { data: profile } = await supabase
    .from("profiles_public")
    .select("onboarded_at, is_creator, is_operator")
    .eq("id", user.id)
    .maybeSingle();
  return homePathFor({ isAdmin: isAdminFromAppMetadata(user.app_metadata), profile });
}

export async function signUp(next: string | null, formData: FormData): Promise<ActionState<{ checkEmail: boolean; email: string }>> {
  if (!isSupabaseConfigured()) return fail(NOT_CONFIGURED);
  const parsed = signUpSchema.safeParse(formDataToObject(formData));
  if (!parsed.success) return fail("Please check the highlighted fields.", flattenErrors(parsed.error));

  const { email, password, full_name } = parsed.data;
  const target = safeNextPath(next, "");
  const onboarding = `/onboarding${target ? `?next=${encodeURIComponent(target)}` : ""}`;

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      // Stored privately as the legal name by the new-user trigger; the public name starts anonymous.
      data: { full_name },
      emailRedirectTo: `${await origin()}/auth/confirm?next=${encodeURIComponent(onboarding)}`,
    },
  });

  if (error) {
    if (/password/i.test(error.message)) return fail(error.message, { password: error.message });
    if (/rate limit/i.test(error.message)) return fail("Too many attempts. Please wait a few minutes and try again.");
    return fail("We could not create your account. Please try again.");
  }

  if (data.session) redirect(onboarding);
  return { ok: true, data: { checkEmail: true, email } };
}

export async function signIn(next: string | null, formData: FormData): Promise<ActionState> {
  if (!isSupabaseConfigured()) return fail(NOT_CONFIGURED);
  const parsed = signInSchema.safeParse(formDataToObject(formData));
  if (!parsed.success) return fail("Please check the highlighted fields.", flattenErrors(parsed.error));

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error || !data.user) {
    if (error && /confirm/i.test(error.message)) return fail("Please confirm your email address first. Check your inbox.");
    if (error && /rate limit/i.test(error.message)) return fail("Too many attempts. Please wait a few minutes and try again.");
    return fail("The email or password is incorrect.");
  }

  await supabase.rpc("touch_last_active");
  const home = await homeFor(data.user);
  const target = safeNextPath(next, "");
  if (home === "/onboarding") redirect(`/onboarding${target ? `?next=${encodeURIComponent(target)}` : ""}`);
  redirect(target || home);
}

/**
 * Start Google sign-in. Supabase holds the Google client secret (set in the Supabase
 * dashboard); this only asks Supabase for the Google consent URL and sends the user there.
 * New Google users land on onboarding. Google's name for them is stored privately (profiles_private).
 */
export async function signInWithGoogle(next: string | null): Promise<ActionState> {
  if (!isSupabaseConfigured()) return fail(NOT_CONFIGURED);
  const target = safeNextPath(next, "");
  const after = target || "/onboarding";
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: `${await origin()}/auth/confirm?next=${encodeURIComponent(after)}` },
  });
  if (error || !data.url) return fail("Google sign-in is not available right now. Please use your email instead.");
  redirect(data.url);
}

export async function requestPasswordReset(formData: FormData): Promise<ActionState> {
  if (!isSupabaseConfigured()) return fail(NOT_CONFIGURED);
  const parsed = emailSchema.safeParse(formDataToObject(formData));
  if (!parsed.success) return fail("Please check the highlighted fields.", flattenErrors(parsed.error));
  const supabase = await createClient();
  const { error } = await supabase.auth.resetPasswordForEmail(parsed.data.email, {
    redirectTo: `${await origin()}/auth/confirm?next=${encodeURIComponent("/auth/reset-password")}`,
  });
  if (error && /rate limit/i.test(error.message)) return fail("Too many attempts. Please wait a few minutes and try again.");
  // Same response whether or not the address exists, to avoid account enumeration.
  return { ok: true, message: "If an account exists for that address, a reset link is on its way." };
}

export async function updatePassword(formData: FormData): Promise<ActionState> {
  if (!isSupabaseConfigured()) return fail(NOT_CONFIGURED);
  const parsed = newPasswordSchema.safeParse(formDataToObject(formData));
  if (!parsed.success) return fail("Please check the highlighted fields.", flattenErrors(parsed.error));
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return fail("Your reset link has expired. Request a new one.");
  const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
  if (error) return fail(error.message.includes("different") ? error.message : "We could not update your password.");
  redirect(await homeFor(auth.user));
}

/**
 * The three onboarding steps in one call. public.complete_onboarding() validates
 * everything again and writes the profile, operator preferences and (for creators)
 * a private draft listing in a single transaction.
 */
export async function completeOnboarding(next: string | null, formData: FormData): Promise<ActionState> {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) redirect("/auth/sign-in");
  const parsed = onboardingSchema.safeParse(formDataToObject(formData));
  if (!parsed.success) return fail("Please check the highlighted fields.", flattenErrors(parsed.error));

  const { data: draftId, error } = await supabase.rpc("complete_onboarding", parsed.data);
  if (error) return fail(toUserMessage(error));

  revalidatePath("/", "layout");
  // A new creator finishes their draft first; anyone else goes where they were heading.
  if (draftId) redirect(`/creator/projects/${draftId}/edit`);
  const target = safeNextPath(next, "");
  redirect(target || "/operator");
}

async function signedInClient() {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  return { supabase, user: auth.user };
}

export async function updateProfile(formData: FormData): Promise<ActionState> {
  const { supabase, user } = await signedInClient();
  if (!user) return fail("Please sign in again.");
  const parsed = profileSchema.safeParse(formDataToObject(formData));
  if (!parsed.success) return fail("Please check the highlighted fields.", flattenErrors(parsed.error));
  const { error } = await supabase.from("profiles_public").update(parsed.data).eq("id", user.id);
  if (error) return fail(toUserMessage(error));
  revalidatePath("/", "layout");
  return { ok: true, message: "Profile updated" };
}

export async function updatePrivateDetails(formData: FormData): Promise<ActionState> {
  const { supabase, user } = await signedInClient();
  if (!user) return fail("Please sign in again.");
  const parsed = privateProfileSchema.safeParse(formDataToObject(formData));
  if (!parsed.success) return fail("Please check the highlighted fields.", flattenErrors(parsed.error));
  const { error } = await supabase.from("profiles_private").update(parsed.data).eq("id", user.id);
  if (error) return fail(toUserMessage(error));
  revalidatePath("/settings");
  return { ok: true, message: "Private details saved" };
}

export async function updateOperatorPrefs(formData: FormData): Promise<ActionState> {
  const { supabase, user } = await signedInClient();
  if (!user) return fail("Please sign in again.");
  const parsed = operatorPrefsSchema.safeParse(formDataToObject(formData));
  if (!parsed.success) return fail("Please check the highlighted fields.", flattenErrors(parsed.error));
  const { error } = await supabase.from("operator_prefs").update(parsed.data).eq("user_id", user.id);
  if (error) return fail(toUserMessage(error));
  revalidatePath("/settings");
  return { ok: true, message: "Preferences saved" };
}

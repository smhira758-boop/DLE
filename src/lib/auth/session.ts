import "server-only";
import { cache } from "react";
import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";
import { isSupabaseConfigured } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";
import { homePathFor, isAdminFromAppMetadata } from "@/lib/auth/home";
import type { Profile } from "@/types/domain";

export interface SessionUser {
  id: string;
  email: string | null;
  profile: Profile | null;
  isAdmin: boolean;
}

/**
 * The verified current user (validated against Supabase Auth, not just the
 * cookie), their public profile and whether their app_metadata grants admin.
 * Cached per request.
 */
export const getSessionUser = cache(async (): Promise<SessionUser | null> => {
  // Session-dependent output must never be prerendered, even when env vars are absent at build time.
  await connection();
  if (!isSupabaseConfigured()) return null;
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) return null;

  // my_profile is the caller's own full row; other members only see the public columns.
  const { data: profile } = await supabase.from("my_profile").select("*").maybeSingle();

  return {
    id: data.user.id,
    email: data.user.email ?? null,
    profile: (profile as Profile | null) ?? null,
    isAdmin: isAdminFromAppMetadata(data.user.app_metadata),
  };
});

/** Require a signed-in user; otherwise send them to sign in and come back. */
export async function requireUser(nextPath: string, { allowUnonboarded = false } = {}) {
  const user = await getSessionUser();
  if (!user) redirect(`/auth/sign-in?next=${encodeURIComponent(nextPath)}`);
  if (!allowUnonboarded && !user.profile?.onboarded_at) {
    redirect(`/onboarding?next=${encodeURIComponent(nextPath)}`);
  }
  return user;
}

/** Admin pages 404 for everyone else, so their existence is not advertised. */
export async function requireAdmin() {
  const user = await getSessionUser();
  if (!user || !user.isAdmin) notFound();
  return user;
}

/** Members who have not onboarded go to onboarding; everyone else, admins included, to the one dashboard. */
export function workspaceHome(user: SessionUser) {
  return homePathFor({ isAdmin: user.isAdmin, profile: user.profile });
}

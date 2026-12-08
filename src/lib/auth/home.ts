/**
 * Admin rights come only from the Supabase JWT claim app_metadata.role = "admin".
 * app_metadata can be changed only with the service role, never by the user, and the
 * database enforces the same rule in public.is_admin().
 */
export function isAdminFromAppMetadata(appMetadata: Record<string, unknown> | null | undefined): boolean {
  return appMetadata?.role === "admin";
}

interface HomeInput {
  isAdmin: boolean;
  profile: { onboarded_at: string | null; is_creator: boolean; is_operator: boolean } | null;
}

/** Where a signed-in member lands by default. Members with both roles start on the creator side. */
export function homePathFor({ isAdmin, profile }: HomeInput): string {
  if (!profile?.onboarded_at) return "/onboarding";
  if (isAdmin) return "/admin";
  if (profile.is_operator && !profile.is_creator) return "/operator";
  return "/creator";
}

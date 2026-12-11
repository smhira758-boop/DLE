import "server-only";
import { cache } from "react";
import { getSessionUser } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";

export interface ViewerRoles {
  isCreator: boolean;
  isOperator: boolean;
  ownsProjects: boolean;
}

/**
 * Which dashboard sections the signed-in member sees. Owning a project makes someone a
 * creator in the UI even if they did not pick that role during onboarding. A member with
 * no role at all (for example an administrator) is shown the operator side.
 */
export const getViewerRoles = cache(async (): Promise<ViewerRoles | null> => {
  const user = await getSessionUser();
  if (!user) return null;
  const supabase = await createClient();
  const { count } = await supabase
    .from("projects")
    .select("id", { count: "exact", head: true })
    .eq("creator_id", user.id);
  const ownsProjects = (count ?? 0) > 0;
  const isCreator = Boolean(user.profile?.is_creator) || ownsProjects;
  const isOperator = Boolean(user.profile?.is_operator) || !isCreator;
  return { isCreator, isOperator, ownsProjects };
});

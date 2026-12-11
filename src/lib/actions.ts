import type { FieldErrors } from "@/lib/validations";
import { planRequiredFromError, type PaidPlan } from "@/lib/plans";

export type ActionState<T = undefined> = {
  ok: boolean;
  message?: string;
  fieldErrors?: FieldErrors;
  data?: T;
  /** Set when the action needs a paid plan: the UI opens the upgrade dialog instead of showing an error. */
  upgrade?: PaidPlan;
} | null;

interface PgLikeError {
  code?: string;
  message?: string;
  details?: string | null;
}

// Messages raised by our own workflow functions are written for end users.
const SAFE_WORKFLOW_CODES = new Set(["P0001", "P0002", "23514"]);

/** Turn a Supabase/Postgres error into a message that is safe to show. */
export function toUserMessage(error: PgLikeError | null | undefined, fallback = "Something went wrong. Please try again.") {
  if (!error) return fallback;
  const code = error.code ?? "";
  const message = error.message ?? "";

  // Errors our own SQL raises with a machine-readable prefix and a user-facing sentence.
  const tagged = /^(?:ERROR:\s*)?(RATE_LIMITED|PRO_SEATS_FULL|HANDLE_[A-Z_]+):\s*([\s\S]+)$/.exec(message);
  if (tagged) return tagged[2]!.trim();
  const plan = planRequiredFromError(error);
  if (plan) return `This needs the ${plan === "pro" ? "Pro" : "Basic"} plan.`;

  if (SAFE_WORKFLOW_CODES.has(code) && message && !/violates check constraint/.test(message)) {
    return message.replace(/^ERROR:\s*/, "");
  }
  if (code === "23505") {
    if (/applications_one_live/.test(message)) return "You have already applied to operate this project.";
    if (/reports_one_open/.test(message)) return "You already have an open report for this listing.";
    if (/open lease/.test(message)) return "This project already has an open lease record.";
    if (/saved_projects/.test(message)) return "This project is already saved.";
    return "That record already exists.";
  }
  if (code === "42501" || /row-level security/i.test(message)) {
    if (/suspended/.test(message)) return "This account is suspended.";
    if (/review workflow|cannot be edited/.test(message)) return message;
    return "You do not have permission to do that.";
  }
  if (code === "23503") return "A related record no longer exists. Refresh and try again.";
  if (code === "22P02" || code === "23502" || code === "23514") return "Some of the information is not valid.";
  if (/fetch failed|network/i.test(message)) return "We could not reach the server. Check your connection and try again.";
  console.error("[action] unexpected database error", { code, message });
  return fallback;
}

export function fail(message: string, fieldErrors?: FieldErrors): ActionState<never> {
  return { ok: false, message, fieldErrors };
}

/** A failure that asks for a paid plan; the client shows the upgrade dialog. */
export function needsPlan(plan: PaidPlan, message?: string): ActionState<never> {
  return { ok: false, upgrade: plan, message: message ?? `This needs the ${plan === "pro" ? "Pro" : "Basic"} plan.` };
}

/**
 * Map a database error from a plan-gated call. 'PLAN_REQUIRED:<plan>' always becomes an
 * upgrade prompt; a bare permission error (42501, e.g. an RLS refusal) does too when the
 * caller is known to be below the plan the action needs.
 */
export function failFromError(
  error: { code?: string; message?: string } | null | undefined,
  gate?: { plan: PaidPlan; viewerHasIt: boolean },
): ActionState<never> {
  const plan = planRequiredFromError(error);
  if (plan) return needsPlan(plan);
  if (gate && !gate.viewerHasIt && (error?.code === "42501" || /row-level security/i.test(error?.message ?? ""))) {
    return needsPlan(gate.plan);
  }
  return fail(toUserMessage(error));
}

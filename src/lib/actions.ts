import type { FieldErrors } from "@/lib/validations";

export type ActionState<T = undefined> = {
  ok: boolean;
  message?: string;
  fieldErrors?: FieldErrors;
  data?: T;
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

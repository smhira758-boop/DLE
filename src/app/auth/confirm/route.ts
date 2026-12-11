import type { EmailOtpType } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { safeNextPath } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";

/**
 * Landing point for links in Supabase auth emails (sign-up confirmation,
 * password reset). Supports both the PKCE `code` flow and `token_hash` links.
 */
const OTP_TYPES = ["signup", "invite", "magiclink", "recovery", "email_change", "email"] as const satisfies readonly EmailOtpType[];

const confirmParamsSchema = z.object({
  code: z.string().min(1).max(512).optional(),
  token_hash: z.string().min(1).max(512).optional(),
  type: z.enum(OTP_TYPES).optional(),
});

export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const next = safeNextPath(searchParams.get("next"), "/onboarding");
  const parsed = confirmParamsSchema.safeParse({
    code: searchParams.get("code") ?? undefined,
    token_hash: searchParams.get("token_hash") ?? undefined,
    type: searchParams.get("type") ?? undefined,
  });
  if (!parsed.success) return NextResponse.redirect(new URL("/auth/sign-in?error=link", origin));
  const { code, token_hash: tokenHash, type } = parsed.data;

  try {
    const supabase = await createClient();
    let error: unknown = new Error("missing code");
    if (code) {
      ({ error } = await supabase.auth.exchangeCodeForSession(code));
    } else if (tokenHash && type) {
      ({ error } = await supabase.auth.verifyOtp({ type, token_hash: tokenHash }));
    }
    if (!error) {
      // Best effort: activity is a ranking signal, never a reason to block sign-in.
      await supabase.rpc("touch_last_active");
      return NextResponse.redirect(new URL(next, origin));
    }
  } catch (error) {
    console.error("[auth/confirm] failed", error);
  }
  return NextResponse.redirect(new URL("/auth/sign-in?error=link", origin));
}

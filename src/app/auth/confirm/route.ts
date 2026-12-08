import type { EmailOtpType } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";
import { safeNextPath } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";

/**
 * Landing point for links in Supabase auth emails (sign-up confirmation,
 * password reset). Supports both the PKCE `code` flow and `token_hash` links.
 */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const next = safeNextPath(searchParams.get("next"), "/onboarding");
  const code = searchParams.get("code");
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type") as EmailOtpType | null;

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

import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { getSupabaseEnv } from "@/lib/env";
import { buildCsp, createNonce } from "@/lib/security/csp";
import type { Database } from "@/types/database";

const PROTECTED_PREFIXES = ["/dashboard", "/creator", "/operator", "/leases", "/admin", "/settings", "/notifications", "/onboarding"];

/**
 * Runs before every page: sets a fresh CSP nonce, refreshes the Supabase session
 * cookie and redirects anonymous visitors away from private areas. Admin pages are
 * checked again on the server (requireAdmin) and by the database (is_admin()).
 */
export async function updateSession(request: NextRequest) {
  const env = getSupabaseEnv();
  const nonce = createNonce();
  const csp = buildCsp(nonce, {
    supabaseUrl: env?.url ?? null,
    dev: process.env.NODE_ENV === "development",
    https: request.nextUrl.protocol === "https:",
  });

  // Next.js reads the nonce from the request's CSP header and applies it to its scripts.
  const forward = () => {
    const headers = new Headers(request.headers);
    headers.set("x-nonce", nonce);
    headers.set("content-security-policy", csp);
    return NextResponse.next({ request: { headers } });
  };
  const withCsp = (response: NextResponse) => {
    response.headers.set("content-security-policy", csp);
    return response;
  };

  let response = forward();
  if (!env) return withCsp(response);

  const supabase = createServerClient<Database>(env.url, env.anonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = forward();
        cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
      },
    },
  });

  // Do not run code between createServerClient and getClaims(): it refreshes the session.
  const { data } = await supabase.auth.getClaims();
  const signedIn = Boolean(data?.claims?.sub);

  const { pathname, search } = request.nextUrl;
  if (!signedIn && PROTECTED_PREFIXES.some((p) => pathname === p || pathname.startsWith(`${p}/`))) {
    const url = request.nextUrl.clone();
    url.pathname = "/auth/sign-in";
    url.search = `?next=${encodeURIComponent(pathname + search)}`;
    const redirect = NextResponse.redirect(url);
    response.cookies.getAll().forEach((c) => redirect.cookies.set(c));
    return withCsp(redirect);
  }

  return withCsp(response);
}

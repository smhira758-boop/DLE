/**
 * Content-Security-Policy for every HTML response. Scripts run only with the per-request
 * nonce (Next.js adds it to its own scripts); 'strict-dynamic' lets those load chunks.
 * Network access is limited to this origin and the Supabase project; form posts may
 * also go to Supabase Auth and Google for OAuth redirects.
 */
export function buildCsp(nonce: string, options: { supabaseUrl?: string | null; dev?: boolean; https?: boolean } = {}) {
  const supabase = options.supabaseUrl ? new URL(options.supabaseUrl).origin : null;
  const supabaseWs = supabase ? supabase.replace(/^http/, "ws") : null;
  const google = "https://accounts.google.com";
  const directives: Record<string, string[]> = {
    "default-src": ["'self'"],
    "script-src": ["'self'", `'nonce-${nonce}'`, "'strict-dynamic'", ...(options.dev ? ["'unsafe-eval'"] : [])],
    // React writes style attributes (e.g. avatar colours); no user content reaches styles.
    "style-src": ["'self'", "'unsafe-inline'"],
    "img-src": ["'self'", "data:", "blob:", ...(supabase ? [supabase] : [])],
    "media-src": ["'self'", "blob:", ...(supabase ? [supabase] : [])],
    "font-src": ["'self'"],
    "connect-src": ["'self'", ...(supabase && supabaseWs ? [supabase, supabaseWs] : []), ...(options.dev ? ["ws:"] : [])],
    "frame-src": ["'none'"],
    "object-src": ["'none'"],
    "base-uri": ["'self'"],
    "form-action": ["'self'", ...(supabase ? [supabase] : []), google],
    "frame-ancestors": ["'none'"],
    "manifest-src": ["'self'"],
    "worker-src": ["'self'", "blob:"],
  };
  const policy = Object.entries(directives)
    .map(([k, v]) => `${k} ${v.join(" ")}`)
    .join("; ");
  // Only upgrade when the site itself is served over HTTPS (not for a local production run).
  return options.https ? `${policy}; upgrade-insecure-requests` : policy;
}

export function createNonce() {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  let binary = "";
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary);
}

// Checks that .env.local points at a Supabase project that is set up correctly.
// Usage: npm run db:check
// Uses only the public anon key. It never needs, and refuses, the service-role key.
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

const envPath = join(import.meta.dirname, "..", ".env.local");
if (!existsSync(envPath)) fail("No .env.local file. Copy .env.example to .env.local and fill in the Supabase values.");
const env = Object.fromEntries(
  readFileSync(envPath, "utf8")
    .split(/\r?\n/)
    .filter((l) => l.trim() && !l.trim().startsWith("#") && l.includes("="))
    .map((l) => [l.slice(0, l.indexOf("=")).trim(), l.slice(l.indexOf("=") + 1).trim().replace(/^["']|["']$/g, "")]),
);

const url = (env.NEXT_PUBLIC_SUPABASE_URL || "").replace(/\/$/, "");
const key = env.NEXT_PUBLIC_SUPABASE_ANON_KEY || env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || "";
if (!/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(url)) fail(`NEXT_PUBLIC_SUPABASE_URL looks wrong: "${url}"`);
if (!key) fail("NEXT_PUBLIC_SUPABASE_ANON_KEY is empty.");
if (key.startsWith("sb_secret_") || jwtRole(key) === "service_role")
  fail("That is the SECRET service-role key. Use the anon / publishable key instead, and never share the secret one.");

const headers = { apikey: key, Authorization: `Bearer ${key}` };
let problems = 0;
const ok = (m) => console.log(`  ok    ${m}`);
const bad = (m) => (problems++, console.log(`  FAIL  ${m}`));
const note = (m) => console.log(`  note  ${m}`);

console.log(`Checking ${url}\n`);

// 1. Database schema (the public marketplace view is readable by anyone).
const rest = await fetch(`${url}/rest/v1/marketplace_listings?select=id&limit=1`, { headers }).catch((e) => e);
if (rest instanceof Error) fail(`Could not reach Supabase: ${rest.message}`);
if (rest.status === 401) fail("Supabase rejected the key (401). Re-copy the anon key from Project Settings -> API.");
if (rest.ok) ok("Database tables are set up");
else bad(`Database tables missing (${rest.status}). Run supabase/setup/1-schema.sql in the SQL editor.`);
if (rest.ok) {
  // Added by the accounts migration (profiles_public, profiles_private, entitlements, operator_prefs).
  const accounts = await fetch(`${url}/rest/v1/profiles_public?select=id&limit=1`, { headers });
  if (accounts.ok) ok("Account tables are set up");
  else bad("Account tables missing. Apply the latest migrations (npx supabase db push, or re-run 1-schema.sql on a fresh project).");
}

// 2. Storage buckets.
for (const bucket of ["project-media", "project-evidence"]) {
  const r = await fetch(`${url}/storage/v1/object/${bucket}/__check__.txt`, { headers });
  const body = await r.text();
  if (/bucket not found/i.test(body)) bad(`Storage bucket "${bucket}" missing. Run 1-schema.sql.`);
  else ok(`Storage bucket "${bucket}" exists`);
}

// 3. Auth settings.
const settings = await fetch(`${url}/auth/v1/settings`, { headers }).then((r) => (r.ok ? r.json() : null));
if (settings) {
  ok("Auth is reachable");
  note(settings.mailer_autoconfirm ? "Email confirmation is OFF (fine for testing)" : "Email confirmation is ON. Free projects send only a few emails per hour.");
  const google = settings.external?.google;
  if (google) ok("Google sign-in is enabled in Supabase");
  else note("Google sign-in is not enabled yet (Authentication -> Sign In / Providers -> Google)");
  if (google && env.NEXT_PUBLIC_GOOGLE_AUTH !== "true") note("Set NEXT_PUBLIC_GOOGLE_AUTH=true in .env.local to show the Google button");
} else bad("Could not read auth settings");

console.log(problems ? `\n${problems} problem(s) found.` : "\nAll good. Run `npm run dev` and open http://localhost:3000");
process.exit(problems ? 1 : 0);

function jwtRole(token) {
  try {
    return JSON.parse(Buffer.from(token.split(".")[1], "base64url").toString()).role;
  } catch {
    return null;
  }
}
function fail(message) {
  console.error(`\n  FAIL  ${message}\n`);
  process.exit(1);
}

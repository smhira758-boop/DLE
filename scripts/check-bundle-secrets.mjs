#!/usr/bin/env node
/**
 * Fails (exit 1) if anything that looks like the Supabase service role key, or the key
 * itself, appears in the browser bundle (.next/static). Runs after `npm run build`.
 *
 *   node scripts/check-bundle-secrets.mjs [dir]
 */
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

export const FORBIDDEN_MARKERS = ["SUPABASE_SERVICE_ROLE_KEY"];
const SECRET_KEY = /sb_secret_[A-Za-z0-9_-]{16,}/g;

function jwtRole(token) {
  try {
    return JSON.parse(Buffer.from(token.split(".")[1], "base64url").toString("utf8")).role ?? null;
  } catch {
    return null;
  }
}

function* files(dir) {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) yield* files(path);
    else if (/\.(js|mjs|cjs|json|html|txt|map)$/.test(name)) yield path;
  }
}

/**
 * Returns a list of "<file>: <reason>" problems; empty when the bundle is clean.
 * @param {string} dir
 * @param {Record<string, string | undefined>} [env]
 * @returns {string[]}
 */
export function scanBundle(dir, env = process.env) {
  if (!existsSync(dir)) return [];
  const needles = [...FORBIDDEN_MARKERS];
  const serviceKey = env.SUPABASE_SERVICE_ROLE_KEY;
  if (serviceKey && serviceKey.length > 20) needles.push(serviceKey);
  const problems = [];
  for (const file of files(dir)) {
    const text = readFileSync(file, "utf8");
    for (const needle of needles) {
      if (text.includes(needle)) problems.push(`${file}: contains ${needle === serviceKey ? "the service role key" : needle}`);
    }
    if (SECRET_KEY.test(text)) problems.push(`${file}: contains an sb_secret_ key`);
    SECRET_KEY.lastIndex = 0;
    // Any JWT whose payload says role=service_role.
    for (const match of text.matchAll(/eyJ[A-Za-z0-9_-]{10,}\.eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}/g)) {
      if (jwtRole(match[0]) === "service_role") problems.push(`${file}: contains a service_role JWT`);
    }
  }
  return problems;
}

if (process.argv[1]?.endsWith("check-bundle-secrets.mjs")) {
  const dir = process.argv[2] ?? join(process.cwd(), ".next", "static");
  if (!existsSync(dir)) {
    console.log(`check-bundle-secrets: ${dir} not found (build first); nothing to check.`);
    process.exit(0);
  }
  const problems = scanBundle(dir);
  if (problems.length) {
    console.error("Secrets found in the browser bundle:\n" + problems.map((p) => `  - ${p}`).join("\n"));
    process.exit(1);
  }
  console.log("check-bundle-secrets: no service role key in .next/static");
}


import { existsSync, mkdtempSync, mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { scanBundle } from "../../scripts/check-bundle-secrets.mjs";

const fakeJwt = (role: string) =>
  ["eyJhbGciOiJIUzI1NiJ9", Buffer.from(JSON.stringify({ role, iss: "supabase-test" })).toString("base64url"), "c2lnbmF0dXJlLXNpZ25hdHVyZQ"].join(".");

describe("browser bundle secret scan", () => {
  it("flags the service role key, its env name and service_role JWTs", () => {
    const dir = mkdtempSync(join(tmpdir(), "dle-bundle-"));
    mkdirSync(join(dir, "chunks"));
    writeFileSync(join(dir, "chunks", "clean.js"), `const anon = "${fakeJwt("anon")}"; const isKey = (k) => k.startsWith("sb_secret_");`);
    expect(scanBundle(dir, {})).toEqual([]);

    writeFileSync(join(dir, "chunks", "leak.js"), `const k = "${fakeJwt("service_role")}"; process.env.SUPABASE_SERVICE_ROLE_KEY;`);
    const problems = scanBundle(dir, { SUPABASE_SERVICE_ROLE_KEY: "super-secret-value-that-is-long" });
    expect(problems.some((p) => p.includes("service_role JWT"))).toBe(true);
    expect(problems.some((p) => p.includes("SUPABASE_SERVICE_ROLE_KEY"))).toBe(true);

    writeFileSync(join(dir, "chunks", "leak2.js"), `const k = "sb_secret_AbCdEfGhIjKlMnOpQrStUv";`);
    expect(scanBundle(dir, {}).some((p) => p.includes("sb_secret_ key"))).toBe(true);
  });

  it("finds nothing in the real build output", () => {
    const dir = join(process.cwd(), ".next", "static");
    if (!existsSync(dir)) return; // not built yet; `npm run build` runs the same check
    expect(scanBundle(dir)).toEqual([]);
  });
});

import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { createDb } from "./harness";

describe("SQL editor bundle", () => {
  it("is in sync with the migrations and applies as a single script", async () => {
    const bundle = readFileSync(join(process.cwd(), "supabase", "setup", "1-schema.sql"), "utf8");
    const dir = join(process.cwd(), "supabase", "migrations");
    for (const file of readdirSync(dir).filter((f) => f.endsWith(".sql"))) {
      expect(bundle, `${file} changed: run npm run db:bundle`).toContain(readFileSync(join(dir, file), "utf8").trim());
    }
    const db = await createDb({ bundle: true });
    const rows = await db.as(null, `select count(*)::int as n from public.marketplace_listings`);
    expect(rows[0]).toEqual({ n: 0 });
  }, 60_000);
});

describe("local seed data", () => {
  it("applies cleanly and every demo listing is flagged and labelled", async () => {
    const db = await createDb();
    await db.pg.exec(readFileSync(join(process.cwd(), "supabase", "seed.sql"), "utf8"));
    const rows = await db.as<{ is_demo: boolean; tagline: string; description: string }>(
      null,
      `select p.is_demo, p.tagline, p.description from public.marketplace_listings l join public.projects p on p.id = l.id`,
    );
    expect(rows.length).toBeGreaterThan(0);
    for (const row of rows) {
      expect(row.is_demo).toBe(true);
      expect(row.tagline).toContain("DEMO DATA — NOT A REAL LISTING");
      expect(row.description).toContain("DEMO DATA — NOT A REAL LISTING");
    }
  }, 60_000);
});

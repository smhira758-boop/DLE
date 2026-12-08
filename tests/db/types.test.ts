import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { generateTypes, OUTPUT } from "../../scripts/db-types.mjs";

describe("generated database types", () => {
  it("match the migrations (run `npm run db:types` if this fails)", async () => {
    const current = readFileSync(OUTPUT, "utf8").replace(/\r\n/g, "\n");
    expect(current).toBe(await generateTypes());
  });
});

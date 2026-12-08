import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  test: {
    environment: "node",
    fileParallelism: false,
    // PGlite compiles Postgres to WASM; the baseline compiler keeps memory use low.
    execArgv: ["--liftoff-only", "--no-wasm-tier-up"],
    include: ["tests/**/*.test.ts"],
    testTimeout: 30_000,
    hookTimeout: 60_000,
  },
});

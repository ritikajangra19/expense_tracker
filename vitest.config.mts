import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    // "server-only" refuses to load outside Next's server build. Tests run server code directly.
    alias: { "server-only": fileURLToPath(new URL("./tests/server-only-stub.ts", import.meta.url)) },
  },
  test: {
    include: ["tests/**/*.test.ts"],
    // Data tests use a fresh in-memory database, never Neon or the .pglite folder.
    env: { DATABASE_URL: "", LOCAL_DB: "1", PGLITE_DIR: "memory://", SESSION_SECRET: "t".repeat(32) },
  },
});

import path from "node:path";
import { defineConfig } from "vitest/config";
export default defineConfig({ resolve: { alias: { "@": path.resolve(import.meta.dirname, "src"), "server-only": path.resolve(import.meta.dirname, "tests/empty.ts") } }, test: { include: ["tests/**/*.test.ts"], testTimeout: 60_000, hookTimeout: 60_000, env: { DATA_ENCRYPTION_KEY: "MDEyMzQ1Njc4OWFiY2RlZjAxMjM0NTY3ODlhYmNkZWY=", PGLITE_DIR: "memory://" } } });

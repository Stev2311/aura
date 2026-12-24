import { defineConfig } from "vitest/config";
import path from "node:path";
export default defineConfig({
  resolve: { alias: { "@": path.resolve("src"), "server-only": path.resolve("tests/vide.ts") } },
  test: { environment: "node", env: { DATABASE_URL: "postgres://postgres@127.0.0.1:5433/eclaireur" }, fileParallelism: false, hookTimeout: 20000 },
});

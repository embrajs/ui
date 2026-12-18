import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: [
      {
        find: "@embra/ui/primitives",
        replacement: fileURLToPath(new URL("./src/primitives/index.ts", import.meta.url)),
      },
      {
        find: "@embra/ui",
        replacement: fileURLToPath(new URL("./src/index.ts", import.meta.url)),
      },
    ],
  },
  test: {
    environment: "jsdom",
    include: ["src/**/*.test.ts"],
    coverage: {
      include: ["src/**"],
      exclude: ["src/**/*.test.ts", "src/env.d.ts", "src/**/*.css"],
      reporter: ["html", "text", "json-summary"],
      thresholds: {
        branches: 100,
        functions: 100,
        lines: 100,
        statements: 100,
      },
    },
    execArgv: ["--expose-gc"],
    setupFiles: ["./test/setup.ts"],
  },
});

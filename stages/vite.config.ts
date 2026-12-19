import { fileURLToPath } from "node:url";
import { stagePlugin } from "@embra/stage/vite";
import { defineConfig } from "vite";

const repoRoot = fileURLToPath(new URL("../", import.meta.url));
const embraRoot = fileURLToPath(new URL("../../", import.meta.url));

export default defineConfig(({ command }) => ({
  base: "./",
  plugins: [stagePlugin()],
  server: {
    fs: {
      allow: [repoRoot, embraRoot],
    },
  },
  ...(command === "serve"
    ? {
        define: { __DEV__: "true" },
        resolve: {
          alias: [
            {
              find: "@embra/ui/primitives",
              replacement: fileURLToPath(new URL("../src/primitives/index.ts", import.meta.url)),
            },
            {
              find: "@embra/ui/base.css",
              replacement: fileURLToPath(new URL("../src/base.css", import.meta.url)),
            },
            {
              find: "@embra/ui/styles.css",
              replacement: fileURLToPath(new URL("../src/styles.css", import.meta.url)),
            },
            {
              find: "@embra/ui",
              replacement: fileURLToPath(new URL("../src/index.ts", import.meta.url)),
            },
          ],
        },
      }
    : {}),
  build: {
    outDir: "../docs/stages",
    emptyOutDir: true,
  },
}));

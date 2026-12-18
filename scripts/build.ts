import assert from "node:assert/strict";
import { copyFile, readFile, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { pruneBranchesPlugin } from "@embra/esbuild-plugin-prune-branches";
import { build as buildDts } from "@hyrious/dts";
import { build } from "esbuild";

const root = fileURLToPath(new URL("../", import.meta.url));
const outdir = join(root, "dist");
const entryPoints = {
  index: join(root, "src/index.ts"),
  primitives: join(root, "src/primitives/index.ts"),
};
const { name: packageName } = JSON.parse(await readFile(join(root, "package.json"), "utf8"));
const cachePath = join(root, "mangle-cache.json");
const mangleCache: Record<string, string | false> = JSON.parse(await readFile(cachePath, "utf8"));
const minify = Boolean(process.env.MINIFY);

await rm(outdir, { recursive: true, force: true });

for (const [extension, isDev] of [
  [".mjs", false],
  [".dev.mjs", true],
] as const) {
  const result = await build({
    absWorkingDir: root,
    entryPoints,
    outdir,
    outExtension: { ".js": extension },
    bundle: true,
    format: "esm",
    platform: "neutral",
    packages: "external",
    external: [packageName],
    target: "esnext",
    treeShaking: true,
    define: { __DEV__: String(isDev) },
    minify: !isDev && minify,
    mangleProps: /[^_]_$/,
    mangleQuoted: true,
    mangleCache,
    plugins: [pruneBranchesPlugin({ __DEV__: isDev })],
    logLevel: "info",
  });

  Object.assign(mangleCache, result.mangleCache);
}

await buildDts({
  entryPoints,
  outdir,
  exclude: [packageName, `${packageName}/primitives`],
  outputOptions: {
    entryFileNames: "[name].d.mts",
  },
});

await copyFile(join(root, "src/styles.css"), join(outdir, "styles.css"));

for (const name of ["index", "primitives"] as const) {
  const prodBundle = await readFile(join(outdir, `${name}.mjs`), "utf8");
  const devBundle = await readFile(join(outdir, `${name}.dev.mjs`), "utf8");
  assert(!/process\.env|__DEV__/.test(prodBundle), `Dev token leaked into ${name}.mjs`);
  assert(!/process\.env|__DEV__/.test(devBundle), `Unresolved env token leaked into ${name}.dev.mjs`);
  assert(!/\.css["']/.test(prodBundle), `CSS import leaked into ${name}.mjs`);
}
const indexProd = await readFile(join(outdir, "index.mjs"), "utf8");
assert(indexProd.includes('"@embra/ui/primitives"'), "index.mjs must externally import @embra/ui/primitives");

await writeFile(cachePath, `${JSON.stringify(mangleCache, null, 2)}\n`);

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
const agentRef = `Full usage guide and AI agent reference: \`../llms.txt\` (\`node_modules/${packageName}/llms.txt\`).`;
const jsBanner = `/** ${agentRef} */`;
const dtsBanner = `/**\n * ${agentRef}\n *\n * @packageDocumentation\n */\n\n`;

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
    banner: { js: jsBanner },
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

for (const name of Object.keys(entryPoints)) {
  const dtsPath = join(outdir, `${name}.d.mts`);
  const dts = await readFile(dtsPath, "utf8");
  await writeFile(dtsPath, `${dtsBanner}${dts}`, "utf8");
}

const layerBodyPattern = /^[\s\S]*?@layer embra-ui\s*\{([\s\S]*)\}\s*$/;

const baseCss = await readFile(join(root, "src/base.css"), "utf8");
const baseMatch = baseCss.match(layerBodyPattern);
assert(baseMatch, "src/base.css must wrap rules inside @layer embra-ui { ... }");
await copyFile(join(root, "src/base.css"), join(outdir, "base.css"));

const stylesCss = await readFile(join(root, "src/styles.css"), "utf8");
assert(/@import\s+["']\.\/base\.css["'];/.test(stylesCss), 'src/styles.css must start with @import "./base.css";');
const stylesMatch = stylesCss.match(layerBodyPattern);
assert(stylesMatch, "src/styles.css must wrap rules inside @layer embra-ui { ... }");

const header =
  "/* @embra/ui complete optional visual system (Radix Pure Gray 12-Step + #fb4a1b Ember accent + macOS HIG density).\n" +
  ' * Never imported by JS — opt in explicitly via `import "@embra/ui/styles.css"`. */\n\n';
const baseBody = baseMatch[1].replace(/^\n+|\n+$/g, "");
const stylesBody = stylesMatch[1].replace(/^\n+|\n+$/g, "");
await writeFile(join(outdir, "styles.css"), `${header}@layer embra-ui {\n${baseBody}\n\n${stylesBody}\n}\n`, "utf8");

for (const name of ["index", "primitives"] as const) {
  const prodBundle = await readFile(join(outdir, `${name}.mjs`), "utf8");
  const devBundle = await readFile(join(outdir, `${name}.dev.mjs`), "utf8");
  const dtsBundle = await readFile(join(outdir, `${name}.d.mts`), "utf8");
  assert(prodBundle.startsWith(jsBanner), `Missing agent banner in ${name}.mjs`);
  assert(devBundle.startsWith(jsBanner), `Missing agent banner in ${name}.dev.mjs`);
  assert(dtsBundle.startsWith(dtsBanner), `Missing agent banner in ${name}.d.mts`);
  assert(!/process\.env|__DEV__/.test(prodBundle), `Dev token leaked into ${name}.mjs`);
  assert(!/process\.env|__DEV__/.test(devBundle), `Unresolved env token leaked into ${name}.dev.mjs`);
  assert(!/\.css["']/.test(prodBundle), `CSS import leaked into ${name}.mjs`);
}
const indexProd = await readFile(join(outdir, "index.mjs"), "utf8");
assert(indexProd.includes('"@embra/ui/primitives"'), "index.mjs must externally import @embra/ui/primitives");

await writeFile(cachePath, `${JSON.stringify(mangleCache, null, 2)}\n`);

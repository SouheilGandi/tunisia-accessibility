// MapLibre GL draws tiles in a web worker loaded from a separate file next to
// its module build. The bundler does not emit that file, so the map stayed
// blank. Copy it to public/ under its version, and the map points at it with
// setWorkerUrl (src/components/places-map.tsx). Runs after every install.
import { copyFileSync, mkdirSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const packageDir = dirname(require.resolve("maplibre-gl/package.json", { paths: [root] }));
const { version } = JSON.parse(readFileSync(join(packageDir, "package.json"), "utf8"));

const outDir = join(root, "public", "maplibre");
mkdirSync(outDir, { recursive: true });
// Remove workers from earlier versions.
for (const file of readdirSync(outDir)) rmSync(join(outDir, file));
copyFileSync(
  join(packageDir, "dist", "maplibre-gl-worker.mjs"),
  join(outDir, `maplibre-gl-worker-${version}.mjs`),
);
console.log(`Copied MapLibre ${version} worker to public/maplibre/`);

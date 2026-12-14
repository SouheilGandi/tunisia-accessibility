import "maplibre-gl/dist/maplibre-gl.css";

/**
 * OpenFreeMap's quiet basemaps (free, no key): "positron" in light mode and
 * "dark" in dark mode, so pins and the sheet stand out as in the design.
 */
export function mapStyleUrl(): string {
  const dark = window.matchMedia("(prefers-color-scheme: dark)").matches;
  return `https://tiles.openfreemap.org/styles/${dark ? "dark" : "positron"}`;
}

/**
 * Loads MapLibre GL only when a map is actually shown (about 1.6 MB with its
 * worker), and points it at the worker copied to public/ on install by
 * scripts/copy-maplibre-worker.mjs.
 */
export async function loadMapLibre() {
  const maplibre = await import("maplibre-gl");
  maplibre.setWorkerUrl(`/maplibre/maplibre-gl-worker-${maplibre.getVersion()}.mjs`);
  return maplibre;
}

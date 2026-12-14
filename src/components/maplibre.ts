import "maplibre-gl/dist/maplibre-gl.css";

export const mapStyleUrl = "https://tiles.openfreemap.org/styles/liberty";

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

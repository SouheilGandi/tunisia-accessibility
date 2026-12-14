/**
 * Imports Greater Tunis places from OpenStreetMap via the Overpass API.
 * Safe to re-run: places are upserted by their OSM id.
 *
 *   pnpm places:import                 # fetch from Overpass
 *   pnpm places:import --file dump.json  # use a saved Overpass response
 *
 * Data © OpenStreetMap contributors, ODbL (ADR 0014).
 */
import { readFile } from "node:fs/promises";
import { greaterTunis } from "../src/modules/places/area";
import { overpassQuery, toPlaceInput, type OverpassElement } from "../src/modules/places/osm";
import { upsertOsmPlaces } from "../src/server/places/repository";
import { scriptDb } from "./db";

const endpoint = process.env.OVERPASS_URL ?? "https://overpass-api.de/api/interpreter";

async function loadElements(): Promise<OverpassElement[]> {
  const fileFlag = process.argv.indexOf("--file");
  if (fileFlag !== -1) {
    const path = process.argv[fileFlag + 1];
    if (!path) throw new Error("--file needs a path");
    return JSON.parse(await readFile(path, "utf8")).elements;
  }
  console.log(`Querying ${endpoint} for Greater Tunis…`);
  const response = await fetch(endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
      "User-Agent": "tunisia-accessibility-import",
    },
    body: new URLSearchParams({ data: overpassQuery(greaterTunis) }),
    signal: AbortSignal.timeout(240_000),
  });
  if (!response.ok) throw new Error(`Overpass returned ${response.status}`);
  return (await response.json()).elements;
}

async function main() {
  const elements = await loadElements();
  const inputs = elements.map(toPlaceInput).filter((p) => p !== null);
  // Deduplicate in case Overpass returns an element twice.
  const unique = [...new Map(inputs.map((p) => [`${p.osmType}/${p.osmId}`, p])).values()];
  console.log(`${elements.length} elements, ${unique.length} importable places.`);

  const { db, close } = scriptDb();
  try {
    const written = await upsertOsmPlaces(db, unique);
    console.log(`Upserted ${written} places.`);
  } finally {
    await close();
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});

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

// `||`, not `??`: .env.example leaves it empty, which means "use the default".
const endpoint = process.env.OVERPASS_URL || "https://overpass-api.de/api/interpreter";

async function loadElements(): Promise<OverpassElement[]> {
  const fileFlag = process.argv.indexOf("--file");
  if (fileFlag !== -1) {
    const path = process.argv[fileFlag + 1];
    if (!path) throw new Error("--file needs a path");
    return JSON.parse(await readFile(path, "utf8")).elements;
  }
  // The public server is often "at capacity" and asks clients to retry.
  const waitsSeconds = [15, 30, 60, 120];
  for (let attempt = 0; ; attempt++) {
    console.log(`Querying ${endpoint} for Greater Tunis…`);
    const result = await queryOverpass();
    if (result.ok) return result.elements;
    const wait = waitsSeconds[attempt];
    if (!result.retry || wait === undefined) throw new Error(result.message);
    console.log(`${result.message}. Retrying in ${wait} s.`);
    await new Promise((resolve) => setTimeout(resolve, wait * 1000));
  }
}

type OverpassResult =
  | { ok: true; elements: OverpassElement[] }
  | { ok: false; retry: boolean; message: string };

async function queryOverpass(): Promise<OverpassResult> {
  let response: Response;
  try {
    response = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
        "User-Agent": "tunisia-accessibility-import",
      },
      body: new URLSearchParams({ data: overpassQuery(greaterTunis) }),
      signal: AbortSignal.timeout(240_000),
    });
  } catch (error) {
    return { ok: false, retry: true, message: `Overpass did not answer (${(error as Error).message})` };
  }
  const text = await response.text();
  if (!response.ok) {
    const busy = [429, 502, 503, 504].includes(response.status);
    return { ok: false, retry: busy, message: `Overpass returned ${response.status}` };
  }
  // Errors can come back as HTML or XML with status 200.
  if (!text.trimStart().startsWith("{")) {
    const detail = text.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim().slice(0, 200);
    return { ok: false, retry: false, message: `Overpass returned an error page: ${detail}` };
  }
  return { ok: true, elements: JSON.parse(text).elements };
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

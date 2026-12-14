import "server-only";
import { cacheLife } from "next/cache";
import { greaterTunis } from "@/modules/places/area";

export interface NominatimResult {
  name: string;
  displayName: string;
  lng: number;
  lat: number;
  osmType: string;
  osmId: number;
}

const userAgent =
  // An empty value (as in .env.example) also falls back.
  process.env.NOMINATIM_USER_AGENT ||
  "tunisia-accessibility (+https://github.com/SouheilGandi/tunisia-accessibility)";

// The Nominatim policy allows at most one request per second. This keeps each
// server instance under that; results are cached so repeats cost nothing.
let nextSlot = 0;
async function waitForSlot() {
  const now = Date.now();
  const wait = Math.max(0, nextSlot - now);
  nextSlot = Math.max(now, nextSlot) + 1000;
  if (wait > 0) await new Promise((resolve) => setTimeout(resolve, wait));
}

/**
 * Fallback search, only called after our own places returned nothing and only
 * on an explicit search (no autocomplete), per ADR 0013.
 */
export async function searchNominatim(query: string, locale: string): Promise<NominatimResult[]> {
  "use cache";
  cacheLife("days");

  const [west, south, east, north] = greaterTunis;
  const url = new URL("https://nominatim.openstreetmap.org/search");
  url.search = new URLSearchParams({
    q: query,
    format: "jsonv2",
    countrycodes: "tn",
    viewbox: `${west},${north},${east},${south}`,
    bounded: "1",
    limit: "10",
    "accept-language": locale,
  }).toString();

  await waitForSlot();
  try {
    const response = await fetch(url, {
      headers: { "User-Agent": userAgent },
      signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) return [];
    const data = (await response.json()) as Array<{
      name?: string;
      display_name: string;
      lat: string;
      lon: string;
      osm_type: string;
      osm_id: number;
    }>;
    return data.map((item) => ({
      name: item.name || item.display_name.split(",")[0],
      displayName: item.display_name,
      lng: Number(item.lon),
      lat: Number(item.lat),
      osmType: item.osm_type,
      osmId: item.osm_id,
    }));
  } catch {
    return [];
  }
}

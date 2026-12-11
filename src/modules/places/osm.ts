import type { BBox } from "./area";
import { categorize, type PlaceCategory } from "./categories";

/** The subset of an Overpass API element that the import reads. */
export interface OverpassElement {
  type: "node" | "way" | "relation";
  id: number;
  lat?: number;
  lon?: number;
  center?: { lat: number; lon: number };
  tags?: Record<string, string>;
}

export interface OsmPlaceInput {
  osmType: OverpassElement["type"];
  osmId: number;
  name: string;
  nameAr: string | null;
  category: PlaceCategory;
  address: string | null;
  lng: number;
  lat: number;
}

/** Overpass QL for every named place of an imported category in the box. */
export function overpassQuery([west, south, east, north]: BBox): string {
  const box = `(${south},${west},${north},${east})`;
  const selectors = [
    `nwr["amenity"~"^(hospital|clinic|doctors|dentist|pharmacy|restaurant|cafe|fast_food|townhall|post_office|police|courthouse|school|university|college|library|bank|bus_station|cinema|theatre|arts_centre|place_of_worship)$"]["name"]${box};`,
    `nwr["shop"~"^(supermarket|mall|department_store)$"]["name"]${box};`,
    `nwr["office"="government"]["name"]${box};`,
    `nwr["railway"="station"]["name"]${box};`,
    `nwr["public_transport"="station"]["name"]${box};`,
    `nwr["tourism"~"^(museum|hotel|gallery)$"]["name"]${box};`,
    `nwr["leisure"~"^(park|sports_centre|stadium)$"]["name"]${box};`,
  ];
  return `[out:json][timeout:180];(${selectors.join("")});out center tags;`;
}

function address(tags: Record<string, string>): string | null {
  const street = [tags["addr:housenumber"], tags["addr:street"]].filter(Boolean).join(" ");
  const parts = [street, tags["addr:city"]].filter(Boolean);
  return parts.length > 0 ? parts.join(", ") : null;
}

/** Maps an Overpass element to a place, or null if it is not importable. */
export function toPlaceInput(element: OverpassElement): OsmPlaceInput | null {
  const tags = element.tags ?? {};
  const name = (tags["name:fr"] ?? tags.name)?.trim();
  if (!name) return null;
  const category = categorize(tags);
  if (!category) return null;
  const lat = element.lat ?? element.center?.lat;
  const lng = element.lon ?? element.center?.lon;
  if (lat === undefined || lng === undefined) return null;
  const nameAr = tags["name:ar"]?.trim();
  return {
    osmType: element.type,
    osmId: element.id,
    name,
    nameAr: nameAr && nameAr !== name ? nameAr : null,
    category,
    address: address(tags),
    lng,
    lat,
  };
}

export function osmUrl(osmType: string, osmId: number): string {
  return `https://www.openstreetmap.org/${osmType}/${osmId}`;
}

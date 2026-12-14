import { eq, sql } from "drizzle-orm";
import type { BBox } from "@/modules/places/area";
import type { PlaceCategory } from "@/modules/places/categories";
import type { OsmPlaceInput } from "@/modules/places/osm";
import type { Database } from "@/server/db/client";
import { places } from "@/server/db/schema";

export interface Place {
  id: string;
  name: string;
  nameAr: string | null;
  category: PlaceCategory;
  address: string | null;
  lng: number;
  lat: number;
  source: "osm" | "contributor";
  osmType: string | null;
  osmId: number | null;
}

const columns = {
  id: places.id,
  name: places.name,
  nameAr: places.nameAr,
  category: places.category,
  address: places.address,
  location: places.location,
  source: places.source,
  osmType: places.osmType,
  osmId: places.osmId,
};

interface Row {
  id: string;
  name: string;
  nameAr: string | null;
  category: string;
  address: string | null;
  location: { x: number; y: number };
  source: string;
  osmType: string | null;
  osmId: number | null;
}

function toPlace({ location, ...row }: Row): Place {
  return {
    ...row,
    category: row.category as PlaceCategory,
    source: row.source as Place["source"],
    lng: location.x,
    lat: location.y,
  };
}

const isUuid = (value: string) =>
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);

export async function getPlace(db: Database, id: string): Promise<Place | null> {
  if (!isUuid(id)) return null;
  const [row] = await db.select(columns).from(places).where(eq(places.id, id)).limit(1);
  return row ? toPlace(row) : null;
}

/** Name search over our own places, best trigram match first. */
export async function searchPlaces(db: Database, query: string, limit = 20): Promise<Place[]> {
  const pattern = `%${query.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
  const rows = await db
    .select(columns)
    .from(places)
    .where(
      sql`(${places.name} ILIKE ${pattern} OR ${places.nameAr} ILIKE ${pattern} OR ${places.name} % ${query})`,
    )
    .orderBy(sql`similarity(${places.name}, ${query}) DESC`, places.name)
    .limit(limit);
  return rows.map(toPlace);
}

export async function placesInBBox(
  db: Database,
  [west, south, east, north]: BBox,
  limit = 500,
): Promise<Place[]> {
  const rows = await db
    .select(columns)
    .from(places)
    .where(
      sql`${places.location} && ST_MakeEnvelope(${west}, ${south}, ${east}, ${north}, 4326)`,
    )
    .limit(limit);
  return rows.map(toPlace);
}

/** Inserts or refreshes imported places, keyed by their OpenStreetMap id. */
export async function upsertOsmPlaces(db: Database, inputs: OsmPlaceInput[]): Promise<number> {
  const batchSize = 500;
  let written = 0;
  for (let i = 0; i < inputs.length; i += batchSize) {
    const batch = inputs.slice(i, i + batchSize);
    await db
      .insert(places)
      .values(
        batch.map((p) => ({
          name: p.name,
          nameAr: p.nameAr,
          category: p.category,
          address: p.address,
          location: { x: p.lng, y: p.lat },
          source: "osm",
          osmType: p.osmType,
          osmId: p.osmId,
        })),
      )
      .onConflictDoUpdate({
        target: [places.osmType, places.osmId],
        set: {
          name: sql`excluded.name`,
          nameAr: sql`excluded.name_ar`,
          category: sql`excluded.category`,
          address: sql`excluded.address`,
          location: sql`excluded.location`,
          updatedAt: sql`now()`,
        },
      });
    written += batch.length;
  }
  return written;
}

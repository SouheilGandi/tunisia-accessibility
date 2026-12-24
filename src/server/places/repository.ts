import { and, count, desc, eq, gt, isNull, sql } from "drizzle-orm";
import { normalizeAnswers } from "@/modules/observations/observation";
import type { ObservationFacts } from "@/modules/observations/summary";
import type { BBox } from "@/modules/places/area";
import type { PlaceCategory } from "@/modules/places/categories";
import type { OsmPlaceInput } from "@/modules/places/osm";
import type { ValidPlaceSuggestion } from "@/modules/places/suggestion";
import type { Database } from "@/server/db/client";
import { confirmations, observations, places } from "@/server/db/schema";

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
  /** Added by a contributor and not yet reviewed by a moderator. */
  suggested: boolean;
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
  reviewedAt: places.reviewedAt,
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
  reviewedAt: Date | null;
}

function toPlace({ location, reviewedAt, ...row }: Row): Place {
  return {
    ...row,
    suggested: row.source === "contributor" && reviewedAt === null,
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
  // Hidden places (ADR 0026) are gone for readers: their pages return 404.
  const [row] = await db
    .select(columns)
    .from(places)
    .where(and(eq(places.id, id), isNull(places.hiddenAt)))
    .limit(1);
  return row ? toPlace(row) : null;
}

function nameMatches(query: string) {
  const pattern = `%${query.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
  return sql`(${places.name} ILIKE ${pattern} OR ${places.nameAr} ILIKE ${pattern} OR ${places.name} % ${query})`;
}

const insideBBox = ([west, south, east, north]: BBox) =>
  sql`${places.location} && ST_MakeEnvelope(${west}, ${south}, ${east}, ${north}, 4326)`;

/** Which places a filter looks at: a map area, a name, or all of them. */
export interface PlaceScope {
  bbox?: BBox;
  query?: string;
}

export interface DescribedPlace {
  place: Place;
  observations: ObservationFacts[];
}

/**
 * The places in scope that have observations, with what the summary rules
 * need, and how many places are in scope altogether. The rules themselves
 * stay in src/modules/observations. Best name match first, or else the most
 * recently described.
 */
export async function describedPlaces(
  db: Database,
  { bbox, query }: PlaceScope,
): Promise<{ described: DescribedPlace[]; total: number }> {
  const inScope = and(
    isNull(places.hiddenAt),
    bbox ? insideBBox(bbox) : undefined,
    query ? nameMatches(query) : undefined,
  );
  const [rows, [{ total }]] = await Promise.all([
    db
      .select({
        place: columns,
        observationId: observations.id,
        observedOn: observations.observedOn,
        answers: observations.answers,
        // The latest one is enough: it is what renews an observation's date.
        confirmedOn: sql<string | null>`(
          select max(${confirmations.confirmedOn})::text from ${confirmations}
          where ${confirmations.observationId} = ${observations.id}
        )`,
      })
      .from(observations)
      .innerJoin(places, eq(places.id, observations.placeId))
      .where(and(isNull(observations.hiddenAt), inScope))
      .orderBy(
        ...(query ? [sql`similarity(${places.name}, ${query}) DESC`, places.name] : []),
        desc(observations.observedOn),
        desc(observations.createdAt),
      ),
    db.select({ total: count() }).from(places).where(inScope),
  ]);
  const byPlace = new Map<string, DescribedPlace>();
  for (const { place, observationId, observedOn, answers, confirmedOn } of rows) {
    const entry = byPlace.get(place.id) ?? { place: toPlace(place), observations: [] };
    entry.observations.push({
      id: observationId,
      observedOn,
      answers: normalizeAnswers(answers),
      confirmedOn: confirmedOn ? [confirmedOn] : [],
    });
    byPlace.set(place.id, entry);
  }
  return { described: [...byPlace.values()], total };
}

/** Name search over our own places, best trigram match first. */
export async function searchPlaces(db: Database, query: string, limit = 20): Promise<Place[]> {
  const rows = await db
    .select(columns)
    .from(places)
    .where(
      and(
        isNull(places.hiddenAt),
        nameMatches(query),
      ),
    )
    .orderBy(sql`similarity(${places.name}, ${query}) DESC`, places.name)
    .limit(limit);
  return rows.map(toPlace);
}

export async function placesInBBox(
  db: Database,
  bbox: BBox,
  limit = 500,
): Promise<(Place & { observationCount: number })[]> {
  const [west, south, east, north] = bbox;
  const rows = await db
    .select({
      ...columns,
      // Shown on map pins: how much there is to read, never a score. Plain
      // names on purpose: in a single-table select Drizzle drops the table
      // from interpolated columns, and "place_id = id" would match nothing.
      observationCount: sql<number>`(
        select count(*)::int from observations
        where observations.place_id = places.id and observations.hidden_at is null
      )`,
    })
    .from(places)
    .where(
      and(
        isNull(places.hiddenAt),
        insideBBox(bbox),
      ),
    )
    // When there are more than `limit`, keep those nearest the middle of the
    // view, so the part people look at is complete (uses the GiST index).
    .orderBy(
      sql`${places.location} <-> ST_SetSRID(ST_MakePoint(${(west + east) / 2}, ${(south + north) / 2}), 4326)`,
    )
    .limit(limit);
  return rows.map((row) => ({ ...toPlace(row), observationCount: row.observationCount }));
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

/** Places within `meters` of the reader, nearest first, with their distance. */
export async function placesAround(
  db: Database,
  { lng, lat }: { lng: number; lat: number },
  meters: number,
  limit: number,
): Promise<(Place & { meters: number })[]> {
  const point = sql`ST_SetSRID(ST_MakePoint(${lng}, ${lat}), 4326)::geography`;
  const distance = sql<number>`ST_Distance(${places.location}::geography, ${point})`;
  const rows = await db
    .select({ ...columns, meters: distance })
    .from(places)
    .where(and(isNull(places.hiddenAt), sql`ST_DWithin(${places.location}::geography, ${point}, ${meters})`))
    .orderBy(distance, places.name)
    .limit(limit);
  return rows.map(({ meters, ...row }) => ({ ...toPlace(row), meters }));
}

/** Places within `meters` of a point, nearest first, to catch duplicates. */
export async function nearbyPlaces(
  db: Database,
  { lng, lat }: { lng: number; lat: number },
  meters = 75,
  limit = 5,
): Promise<Place[]> {
  const point = sql`ST_SetSRID(ST_MakePoint(${lng}, ${lat}), 4326)`;
  const rows = await db
    .select(columns)
    .from(places)
    .where(
      and(isNull(places.hiddenAt), sql`ST_DWithin(${places.location}::geography, ${point}::geography, ${meters})`),
    )
    .orderBy(sql`${places.location} <-> ${point}`)
    .limit(limit);
  return rows.map(toPlace);
}

export async function insertSuggestedPlace(
  db: Database,
  place: ValidPlaceSuggestion,
  createdBy: string,
): Promise<string> {
  const [row] = await db
    .insert(places)
    .values({
      name: place.name,
      category: place.category,
      address: place.address,
      location: { x: place.lng, y: place.lat },
      source: "contributor",
      createdBy,
    })
    .returning({ id: places.id });
  return row.id;
}

/** Places one contributor added in the last 24 hours, for a flood limit. */
export async function recentSuggestionCount(db: Database, userId: string): Promise<number> {
  const [row] = await db
    .select({ n: count() })
    .from(places)
    .where(and(eq(places.createdBy, userId), gt(places.createdAt, sql`now() - interval '1 day'`)));
  return row.n;
}

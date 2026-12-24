import { parseBBox } from "@/modules/places/area";
import { parseNeeds } from "@/modules/observations/needs";
import { placesByNeed } from "@/server/places/needs";
import { placesInBBox } from "@/server/places/queries";

const limit = 500;

/**
 * Places inside ?bbox=west,south,east,north as a GeoJSON FeatureCollection.
 * With ?need=, only those where these items were reported, plus how many
 * places in the area are unknown (ADR 0029).
 */
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const bbox = parseBBox(searchParams.get("bbox"));
  if (!bbox) {
    return Response.json({ error: "bbox must be west,south,east,north" }, { status: 400 });
  }
  const needs = parseNeeds(searchParams.getAll("need"));
  if (needs.length > 0) {
    const { matches, unknown } = await placesByNeed({ bbox }, needs);
    return Response.json({
      type: "FeatureCollection",
      truncated: matches.length > limit,
      unknown,
      features: matches.slice(0, limit).map(({ place, observationCount, needs }) => ({
        type: "Feature",
        id: place.id,
        geometry: { type: "Point", coordinates: [place.lng, place.lat] },
        properties: {
          id: place.id,
          name: place.name,
          category: place.category,
          observations: observationCount,
          needs,
        },
      })),
    });
  }
  const places = await placesInBBox(bbox);
  return Response.json({
    type: "FeatureCollection",
    truncated: places.length >= limit,
    features: places.map((place) => ({
      type: "Feature",
      id: place.id,
      geometry: { type: "Point", coordinates: [place.lng, place.lat] },
      properties: {
        id: place.id,
        name: place.name,
        category: place.category,
        observations: place.observationCount,
      },
    })),
  });
}

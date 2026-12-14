import { parseBBox } from "@/modules/places/area";
import { placesInBBox } from "@/server/places/queries";

const limit = 500;

/** Places inside ?bbox=west,south,east,north as a GeoJSON FeatureCollection. */
export async function GET(request: Request) {
  const bbox = parseBBox(new URL(request.url).searchParams.get("bbox"));
  if (!bbox) {
    return Response.json({ error: "bbox must be west,south,east,north" }, { status: 400 });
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

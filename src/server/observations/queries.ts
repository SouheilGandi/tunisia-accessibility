import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { db } from "@/server/db/client";
import * as repo from "./repository";

export type { PlaceObservation } from "./repository";

/** Cache tags: one per place, plus one for every observation list. */
export const observationTags = {
  all: "observations",
  place: (placeId: string) => `observations:place:${placeId}`,
};

export async function observationsForPlace(placeId: string) {
  "use cache";
  cacheLife("hours");
  cacheTag(observationTags.all, observationTags.place(placeId));
  return repo.observationsForPlace(db(), placeId);
}

/** The newest observations for the feed, plus one to tell if there are more. */
export async function latestObservations(shown: number) {
  "use cache";
  cacheLife("hours");
  cacheTag(observationTags.all);
  return repo.feedObservations(db(), { limit: shown + 1 });
}

/**
 * Observations near a position. Never cached: a cache entry keyed by the
 * position would store where someone was, and "near me" is per request.
 */
export async function observationsNear(near: { lat: number; lng: number; radiusKm: number }, shown: number) {
  return repo.feedObservations(db(), {
    limit: shown + 1,
    near: { lat: near.lat, lng: near.lng, meters: near.radiusKm * 1000 },
  });
}

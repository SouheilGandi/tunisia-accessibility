import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import type { BBox } from "@/modules/places/area";
import { db } from "@/server/db/client";
import { observationTags } from "@/server/observations/queries";
import * as repo from "./repository";

export type { Place, PlaceScope } from "./repository";

export async function getPlace(id: string) {
  "use cache";
  cacheLife("hours");
  cacheTag(`place:${id}`);
  return repo.getPlace(db(), id);
}

export async function searchPlaces(query: string) {
  "use cache";
  cacheLife("minutes");
  cacheTag("places");
  return repo.searchPlaces(db(), query);
}

/** For the filter by need; the rules run on the result, outside the cache. */
export async function describedPlaces(scope: repo.PlaceScope) {
  "use cache";
  cacheLife("minutes");
  cacheTag("places", observationTags.all);
  return repo.describedPlaces(db(), scope);
}

export async function placesInBBox(bbox: BBox) {
  "use cache";
  cacheLife("minutes");
  // Pins carry observation counts, so new observations refresh them too.
  cacheTag("places", observationTags.all);
  return repo.placesInBBox(db(), bbox);
}

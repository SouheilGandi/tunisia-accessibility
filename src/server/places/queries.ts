import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import type { BBox } from "@/modules/places/area";
import { db } from "@/server/db/client";
import * as repo from "./repository";

export type { Place } from "./repository";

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

export async function placesInBBox(bbox: BBox) {
  "use cache";
  cacheLife("minutes");
  cacheTag("places");
  return repo.placesInBBox(db(), bbox);
}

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

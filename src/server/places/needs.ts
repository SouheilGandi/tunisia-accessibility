import "server-only";
import { io } from "next/cache";
import { filterByNeeds } from "@/modules/observations/needs";
import type { AccessibilityFeature } from "@/modules/observations/features";
import { describedPlaces, type PlaceScope } from "./queries";

/** Places in an area or matching a name where every need was reported. */
export async function placesByNeed(scope: PlaceScope, needs: AccessibilityFeature[]) {
  const { described, total } = await describedPlaces(scope);
  // Staleness depends on today, so it stays out of the cached query.
  await io();
  return filterByNeeds(described, total, needs, new Date());
}

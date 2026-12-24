"use server";

import type { PlaceCategory } from "@/modules/places/categories";
import { displayMeters, nearbyLimit, nearbyMeters, parsePosition, type Position } from "@/modules/places/nearby";
import { db } from "@/server/db/client";
import { placesAround } from "@/server/places/repository";

export interface NearbyPlace {
  id: string;
  name: string;
  category: PlaceCategory;
  address: string | null;
  meters: number;
}

/**
 * The places around the reader, nearest first. As with the feed's "near me"
 * (ADR 0022), the position arrives in the request body, is used for this one
 * query and is neither cached nor kept. Null for a malformed request.
 */
export async function findNearbyPlaces(position: Position): Promise<NearbyPlace[] | null> {
  const at = parsePosition(position);
  if (!at) return null;
  const places = await placesAround(db(), at, nearbyMeters, nearbyLimit);
  return places.map(({ id, name, category, address, meters }) => ({
    id,
    name,
    category,
    address,
    meters: displayMeters(meters),
  }));
}

"use server";

import { parseNearMe, toFeedEntry, type FeedEntry } from "@/modules/feed/feed";
import { observationsNear } from "@/server/observations/queries";

export interface NearMeResult {
  entries: FeedEntry[];
  hasMore: boolean;
  radiusKm: number;
}

/**
 * "Near me": the position arrives in the request body, not the URL, so it
 * stays out of logs and browser history. It is used for this one query and
 * not kept anywhere. Returns null for a malformed request.
 */
export async function observationsNearMe(input: {
  lat: number;
  lng: number;
  radiusKm: number;
  shown: number;
}): Promise<NearMeResult | null> {
  const query = typeof input === "object" && input !== null ? parseNearMe(input) : null;
  if (!query) return null;
  const rows = await observationsNear(query, query.shown);
  const now = new Date();
  return {
    entries: rows.slice(0, query.shown).map((row) => toFeedEntry(row, now)),
    hasMore: rows.length > query.shown,
    radiusKm: query.radiusKm,
  };
}

/** Bounding box as [west, south, east, north] in WGS 84 degrees. */
export type BBox = readonly [west: number, south: number, east: number, north: number];

/**
 * Greater Tunis pilot area: Tunis, Ariana, Ben Arous and Manouba.
 * A generous rectangle is fine: imports and searches only need to stay local.
 */
export const greaterTunis: BBox = [9.85, 36.6, 10.45, 37.05];

export const greaterTunisCenter = { lng: 10.18, lat: 36.81 } as const;

export function parseBBox(value: string | null | undefined): BBox | null {
  if (!value) return null;
  const parts = value.split(",").map(Number);
  if (parts.length !== 4 || parts.some((n) => !Number.isFinite(n))) return null;
  const [west, south, east, north] = parts;
  if (west >= east || south >= north) return null;
  if (west < -180 || east > 180 || south < -90 || north > 90) return null;
  return [west, south, east, north];
}

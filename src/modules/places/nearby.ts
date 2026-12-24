/** Suggesting the places around someone who wants to add an observation (ADR 0030). */

/** Large enough for a hospital, whose point may be far from its entrance. */
export const nearbyMeters = 300;
export const nearbyLimit = 10;

export interface Position {
  lat: number;
  lng: number;
}

/**
 * About 10 m: enough to tell neighbouring doors apart, which the feed's
 * 100 m is not. The browser rounds before sending.
 */
export const roundPosition = ({ lat, lng }: Position): Position => ({
  lat: Math.round(lat * 10_000) / 10_000,
  lng: Math.round(lng * 10_000) / 10_000,
});

/** Validates a position from the browser; anything malformed is refused. */
export function parsePosition(input: unknown): Position | null {
  if (typeof input !== "object" || input === null) return null;
  const { lat, lng } = input as Partial<Record<keyof Position, unknown>>;
  if (typeof lat !== "number" || !Number.isFinite(lat) || Math.abs(lat) > 90) return null;
  if (typeof lng !== "number" || !Number.isFinite(lng) || Math.abs(lng) > 180) return null;
  return roundPosition({ lat, lng });
}

/** Tens of metres, at least 10: a phone's position is no more exact than that. */
export const displayMeters = (meters: number) => Math.max(10, Math.round(meters / 10) * 10);

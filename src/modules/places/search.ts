export const minQueryLength = 2;
export const maxQueryLength = 100;

/** Trims and collapses whitespace; returns null when the query is unusable. */
export function normalizeQuery(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const query = raw.replace(/\s+/g, " ").trim().slice(0, maxQueryLength);
  return query.length >= minQueryLength ? query : null;
}

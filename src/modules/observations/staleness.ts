/**
 * How long an observation stays current before it is labelled "may be
 * outdated": 12 months for every item since the checklist lost its lift
 * item (ADR 0024). Stale observations stay visible; they are never hidden.
 */
export const freshForMonths = 12;

export function staleAfter(observedAt: Date): Date {
  const limit = new Date(observedAt);
  limit.setUTCMonth(limit.getUTCMonth() + freshForMonths);
  return limit;
}

export function isStale(observedAt: Date, now: Date = new Date()): boolean {
  return now.getTime() >= staleAfter(observedAt).getTime();
}

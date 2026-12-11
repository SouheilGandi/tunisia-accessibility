import type { AccessibilityFeature } from "./features";

/**
 * How long an observation of a feature stays current before it is labelled
 * "may be outdated". Lifts break often, so they go stale sooner (ADR 0012).
 * Stale observations stay visible; they are never hidden.
 */
const freshForMonths: Record<AccessibilityFeature, number> = {
  stepFreeEntrance: 12,
  ramp: 12,
  doorWidth: 12,
  accessibleToilet: 12,
  lift: 3,
  parking: 12,
  pathSurface: 12,
};

export function staleAfter(feature: AccessibilityFeature, observedAt: Date): Date {
  const limit = new Date(observedAt);
  limit.setUTCMonth(limit.getUTCMonth() + freshForMonths[feature]);
  return limit;
}

export function isStale(
  feature: AccessibilityFeature,
  observedAt: Date,
  now: Date = new Date(),
): boolean {
  return now.getTime() >= staleAfter(feature, observedAt).getTime();
}

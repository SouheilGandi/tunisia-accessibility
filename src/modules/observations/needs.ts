/**
 * Filter by need (ADR 0029): places where someone reported the checklist
 * items a reader cares about. Not a score and not a ranking: what is unknown
 * is counted and said, and disagreement and age stay visible on each result.
 */
import type { IsoDate } from "./dates";
import { accessibilityFeatures, type AccessibilityFeature } from "./features";
import { featureState, summarizeFeatures, type FeatureSummary, type ObservationFacts } from "./summary";

/** Why a place matches one need. */
export interface NeedReport {
  feature: AccessibilityFeature;
  /** "mixed" when recent reports disagree and at least one says yes. */
  state: "yes" | "mixed";
  /** When someone last saw a "yes" on site. */
  lastSeenOn: IsoDate;
  stale: boolean;
}

/** Reads ?need=a&need=b (or a,b); unknown names are ignored. In checklist order. */
export function parseNeeds(raw: string | string[] | null | undefined): AccessibilityFeature[] {
  const names = new Set([raw ?? []].flat().flatMap((value) => value.split(",")));
  return accessibilityFeatures.filter((feature) => names.has(feature));
}

/** A newer "no" or "partly" rules the place out; an old "yes" still counts, labelled. */
export function matchNeed(summary: FeatureSummary): NeedReport | null {
  const state = featureState(summary);
  if (state !== "yes" && state !== "mixed") return null;
  const yes = summary.reports.find((r) => r.answer === "yes" && (state === "yes" || !r.stale));
  return yes ? { feature: summary.feature, state, lastSeenOn: yes.lastSeenOn, stale: yes.stale } : null;
}

export interface NeedMatches<P> {
  matches: { place: P; observationCount: number; needs: NeedReport[] }[];
  /** Places where at least one need was reported as "partly" or "no". */
  ruledOut: number;
  /** Places where a need was never checked, those without observations included. */
  unknown: number;
}

/**
 * `described` holds the places that have observations; `total` counts every
 * place considered, so the ones nobody described are reported as unknown.
 */
export function filterByNeeds<P>(
  described: { place: P; observations: ObservationFacts[] }[],
  total: number,
  needs: AccessibilityFeature[],
  now: Date,
): NeedMatches<P> {
  const matches: NeedMatches<P>["matches"] = [];
  let ruledOut = 0;
  for (const { place, observations } of described) {
    const wanted = summarizeFeatures(observations, now).filter((s) => needs.includes(s.feature));
    const reports = wanted.map(matchNeed);
    if (reports.every((r) => r !== null)) matches.push({ place, observationCount: observations.length, needs: reports });
    else if (wanted.some((s, i) => s.reports.length > 0 && reports[i] === null)) ruledOut++;
  }
  return { matches, ruledOut, unknown: Math.max(0, total - matches.length - ruledOut) };
}

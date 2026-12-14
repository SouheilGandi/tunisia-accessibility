import { laterDate, startOfDate, type IsoDate } from "./dates";
import { accessibilityFeatures, type AccessibilityFeature, type FeatureAnswer } from "./features";
import type { Answers } from "./observation";
import { isStale } from "./staleness";

export interface ObservationFacts {
  id: string;
  observedOn: IsoDate;
  answers: Answers;
  /** Dates of "I was there too" confirmations. */
  confirmedOn: IsoDate[];
}

export interface FeatureReport {
  observationId: string;
  answer: Exclude<FeatureAnswer, "notChecked">;
  /** The most recent first-hand date: the visit or its latest confirmation. */
  lastSeenOn: IsoDate;
  stale: boolean;
}

export interface FeatureSummary {
  feature: AccessibilityFeature;
  /** Most recently seen first. Empty means unknown. */
  reports: FeatureReport[];
  /** Current (not stale) reports disagree. All of them stay visible. */
  conflicting: boolean;
}

/**
 * How one checklist item is drawn: an observation's own answer, or for a
 * place, "unknown" when nobody checked it and "mixed" when current reports
 * disagree. Never combined across items into a score.
 */
export type AccessState = FeatureAnswer | "unknown" | "mixed";

/** A place's state for one item: the latest report, unless they disagree. */
export function featureState(summary: FeatureSummary): AccessState {
  if (summary.reports.length === 0) return "unknown";
  if (summary.conflicting) return "mixed";
  return summary.reports[0].answer;
}

/** How many reports gave each answer, for "2 say yes, 1 says partly". */
export function answerCounts(reports: FeatureReport[]): { answer: FeatureReport["answer"]; count: number }[] {
  const order: FeatureReport["answer"][] = ["yes", "partly", "no"];
  return order
    .map((answer) => ({ answer, count: reports.filter((r) => r.answer === answer).length }))
    .filter(({ count }) => count > 0);
}

/** A confirmation is a fresh first-hand visit, so it renews the date. */
export function lastSeenOn(observation: Pick<ObservationFacts, "observedOn" | "confirmedOn">) {
  return observation.confirmedOn.reduce(laterDate, observation.observedOn);
}

export function isObservationStale(
  observation: Pick<ObservationFacts, "observedOn" | "confirmedOn">,
  now: Date,
) {
  return isStale(startOfDate(lastSeenOn(observation)), now);
}

/**
 * Per-feature view of a place's observations. Deliberately not a score: every
 * report is kept with its date, unknowns stay unknown, stale reports are
 * labelled but listed, and disagreement is shown rather than resolved.
 */
export function summarizeFeatures(
  observations: ObservationFacts[],
  now: Date = new Date(),
): FeatureSummary[] {
  return accessibilityFeatures.map((feature) => {
    const reports: FeatureReport[] = observations
      .filter((o) => o.answers[feature] !== "notChecked")
      .map((o) => ({
        observationId: o.id,
        answer: o.answers[feature] as FeatureReport["answer"],
        lastSeenOn: lastSeenOn(o),
        stale: isObservationStale(o, now),
      }))
      .sort((a, b) => (a.lastSeenOn < b.lastSeenOn ? 1 : a.lastSeenOn > b.lastSeenOn ? -1 : 0));
    const currentAnswers = new Set(reports.filter((r) => !r.stale).map((r) => r.answer));
    return { feature, reports, conflicting: currentAnswers.size > 1 };
  });
}

import type { IsoDate } from "./dates";
import { earliestObservedOn } from "./observation";

/** Why a contributor cannot correct their own observation. */
export type CorrectionBlock = "hidden" | "confirmed";

/**
 * A contributor may correct their own observation until someone else confirms
 * it (ADR 0027): "I was there too" endorses what the observation said at the
 * time, so its content must not change afterwards. Hidden ones stay as the
 * moderator saw them. Deleting is always allowed.
 */
export function correctionBlock(observation: {
  /** The observation, or its place, was hidden by a moderator. */
  hidden: boolean;
  confirmationCount: number;
}): CorrectionBlock | null {
  if (observation.hidden) return "hidden";
  if (observation.confirmationCount > 0) return "confirmed";
  return null;
}

/**
 * The earliest visit date a correction may use. An observation that has
 * become older than the limit for new ones can still keep its own date.
 */
export function earliestCorrectedOn(today: IsoDate, observedOn: IsoDate): IsoDate {
  const earliest = earliestObservedOn(today);
  return observedOn < earliest ? observedOn : earliest;
}

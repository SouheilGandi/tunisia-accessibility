import { isIsoDate, startOfDate, type IsoDate } from "./dates";
import {
  asksEntranceDetails,
  isEntranceRamp,
  isEntranceSteps,
  noEntranceDetails,
  type EntranceDetails,
} from "./entrance";
import {
  accessibilityFeatures,
  featureAnswers,
  type AccessibilityFeature,
  type FeatureAnswer,
} from "./features";

/** Every feature has an answer; unanswered features are "notChecked". */
export type Answers = Record<AccessibilityFeature, FeatureAnswer>;

export interface ObservationDraft {
  /** Raw answers keyed by feature, as submitted. Missing means "notChecked". */
  answers: Partial<Record<string, unknown>>;
  /** Raw steps and ramp at the entrance; read only for "partly" and "no". */
  entrance?: { steps?: unknown; ramp?: unknown };
  observedOn: string;
  note: string;
  /** The contributor states they were there themselves on that date. */
  firstHand: boolean;
  /** Optional description of the photo for screen reader users. */
  photoAlt: string;
}

export interface ValidObservation {
  answers: Answers;
  entrance: EntranceDetails;
  observedOn: IsoDate;
  note: string | null;
  photoAlt: string | null;
}

export type ObservationError =
  | "notFirstHand"
  | "invalidAnswer"
  | "nothingChecked"
  | "invalidDate"
  | "futureDate"
  | "tooOld"
  | "noteTooLong"
  | "photoAltTooLong";

export const maxNoteLength = 1000;
export const maxPhotoAltLength = 200;

/**
 * An observation must be recent enough to be useful: older visits would be
 * labelled "may be outdated" for every feature as soon as they are posted.
 */
export const maxAgeMonths = 12;

export type Result<T, E> = { ok: true; value: T } | { ok: false; errors: E[] };

const isAnswer = (value: unknown): value is FeatureAnswer =>
  typeof value === "string" && (featureAnswers as readonly string[]).includes(value);

export function emptyAnswers(): Answers {
  return Object.fromEntries(accessibilityFeatures.map((f) => [f, "notChecked"])) as Answers;
}

/** Reads stored answers, treating missing or unknown values as "notChecked". */
export function normalizeAnswers(raw: Partial<Record<string, unknown>> | null | undefined): Answers {
  const answers = emptyAnswers();
  for (const feature of accessibilityFeatures) {
    const value = raw?.[feature];
    if (isAnswer(value)) answers[feature] = value;
  }
  return answers;
}

export function checkedFeatures(answers: Answers): AccessibilityFeature[] {
  return accessibilityFeatures.filter((f) => answers[f] !== "notChecked");
}

/** The earliest visit date accepted today. */
export function earliestObservedOn(today: IsoDate): IsoDate {
  const limit = startOfDate(today);
  limit.setUTCMonth(limit.getUTCMonth() - maxAgeMonths);
  return limit.toISOString().slice(0, 10);
}

/**
 * Validates a submitted checklist. `today` is the current date in the
 * pilot's time zone, passed in so the rule stays deterministic. `earliest`
 * is the oldest visit date accepted; corrections may allow an older one.
 */
export function validateObservation(
  draft: ObservationDraft,
  today: IsoDate,
  earliest: IsoDate = earliestObservedOn(today),
): Result<ValidObservation, ObservationError> {
  const errors: ObservationError[] = [];
  if (!draft.firstHand) errors.push("notFirstHand");

  const answers = emptyAnswers();
  for (const feature of accessibilityFeatures) {
    const value = draft.answers[feature];
    if (value === undefined || value === null || value === "") continue;
    if (isAnswer(value)) answers[feature] = value;
    else errors.push("invalidAnswer");
  }
  if (!errors.includes("invalidAnswer") && checkedFeatures(answers).length === 0) {
    errors.push("nothingChecked");
  }

  const entrance = { ...noEntranceDetails };
  if (asksEntranceDetails(answers.stepFreeEntrance)) {
    const steps = draft.entrance?.steps || "notChecked";
    const ramp = draft.entrance?.ramp || "notChecked";
    if (isEntranceSteps(steps) && isEntranceRamp(ramp)) Object.assign(entrance, { steps, ramp });
    else errors.push("invalidAnswer");
  }

  const observedOn = draft.observedOn.trim();
  if (!isIsoDate(observedOn)) errors.push("invalidDate");
  else if (observedOn > today) errors.push("futureDate");
  else if (observedOn < earliest) errors.push("tooOld");

  const note = draft.note.trim();
  if (note.length > maxNoteLength) errors.push("noteTooLong");
  const photoAlt = draft.photoAlt.trim();
  if (photoAlt.length > maxPhotoAltLength) errors.push("photoAltTooLong");

  if (errors.length > 0) return { ok: false, errors: [...new Set(errors)] };
  return { ok: true, value: { answers, entrance, observedOn, note: note || null, photoAlt: photoAlt || null } };
}

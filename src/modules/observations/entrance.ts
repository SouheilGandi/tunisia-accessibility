/**
 * What stands at an entrance that is not step-free (ADR 0028). One step with
 * some help and five steps are very different, so contributors who answer
 * "partly" or "no" can say more. Never a score, and never required.
 */
import type { FeatureAnswer } from "./features";

/** "notChecked" stays explicit, as in the checklist. */
export const entranceStepCounts = ["one", "two", "threePlus", "notChecked"] as const;
export const entranceRamps = ["none", "fixed", "portable", "tooSteep", "notChecked"] as const;

export type EntranceSteps = (typeof entranceStepCounts)[number];
export type EntranceRamp = (typeof entranceRamps)[number];

export interface EntranceDetails {
  steps: EntranceSteps;
  ramp: EntranceRamp;
}

/** How the details are stored, next to the checklist answers. */
export interface StoredEntrance {
  entranceSteps: EntranceSteps;
  entranceRamp: EntranceRamp;
}

export const noEntranceDetails: EntranceDetails = { steps: "notChecked", ramp: "notChecked" };

export const isEntranceSteps = (value: unknown): value is EntranceSteps =>
  (entranceStepCounts as readonly unknown[]).includes(value);
export const isEntranceRamp = (value: unknown): value is EntranceRamp =>
  (entranceRamps as readonly unknown[]).includes(value);

/** The details only mean something when the entrance is not simply step-free. */
export const asksEntranceDetails = (answer: FeatureAnswer) => answer === "partly" || answer === "no";

export const hasEntranceDetails = ({ steps, ramp }: EntranceDetails) =>
  steps !== "notChecked" || ramp !== "notChecked";

/** Reads stored answers; missing or unknown values are "notChecked". */
export function readEntrance(raw: Partial<Record<string, unknown>> | null | undefined): EntranceDetails {
  return {
    steps: isEntranceSteps(raw?.entranceSteps) ? raw.entranceSteps : "notChecked",
    ramp: isEntranceRamp(raw?.entranceRamp) ? raw.entranceRamp : "notChecked",
  };
}

/** Always writes both keys, so a correction replaces what was there. */
export function storeEntrance({ steps, ramp }: EntranceDetails): StoredEntrance {
  return { entranceSteps: steps, entranceRamp: ramp };
}

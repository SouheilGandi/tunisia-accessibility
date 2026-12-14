/**
 * Wheelchair accessibility features a contributor can report on (ADR 0012,
 * reduced to five in ADR 0024). Answers stored for earlier items (ramp, lift,
 * path surface) stay in the database but are no longer read.
 * This module is framework-free: it must not import Next.js, React or the DB.
 */
export const accessibilityFeatures = [
  "stepFreeEntrance",
  "doorWidth",
  "interiorCirculation",
  "accessibleToilet",
  "parking",
] as const;

export type AccessibilityFeature = (typeof accessibilityFeatures)[number];

/**
 * "notChecked" keeps unknowns explicit instead of implying access is clear.
 * Listed in the order they are shown: yes, partly, no, then not checked.
 */
export const featureAnswers = ["yes", "partly", "no", "notChecked"] as const;

export type FeatureAnswer = (typeof featureAnswers)[number];

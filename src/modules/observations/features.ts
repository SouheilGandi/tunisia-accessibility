/**
 * Wheelchair accessibility features a contributor can report on (ADR 0012).
 * This module is framework-free: it must not import Next.js, React or the DB.
 */
export const accessibilityFeatures = [
  "stepFreeEntrance",
  "ramp",
  "doorWidth",
  "accessibleToilet",
  "lift",
  "parking",
  "pathSurface",
] as const;

export type AccessibilityFeature = (typeof accessibilityFeatures)[number];

/** "notChecked" keeps unknowns explicit instead of implying access is clear. */
export const featureAnswers = ["yes", "no", "partly", "notChecked"] as const;

export type FeatureAnswer = (typeof featureAnswers)[number];

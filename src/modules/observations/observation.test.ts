import { describe, expect, it } from "vitest";
import { isIsoDate, todayInTunis } from "./dates";
import { validateObservation, type ObservationDraft } from "./observation";

const today = "2026-12-14";
const draft = (overrides: Partial<ObservationDraft> = {}): ObservationDraft => ({
  answers: { ramp: "yes" },
  observedOn: "2026-12-10",
  note: "",
  firstHand: true,
  photoAlt: "",
  ...overrides,
});

describe("validateObservation", () => {
  it("fills unanswered features with notChecked, never yes", () => {
    const result = validateObservation(draft(), today);
    expect(result.ok && result.value.answers).toEqual({
      stepFreeEntrance: "notChecked",
      ramp: "yes",
      doorWidth: "notChecked",
      accessibleToilet: "notChecked",
      lift: "notChecked",
      parking: "notChecked",
      pathSurface: "notChecked",
    });
  });

  it("requires at least one checked feature", () => {
    const result = validateObservation(draft({ answers: { lift: "notChecked" } }), today);
    expect(result).toEqual({ ok: false, errors: ["nothingChecked"] });
  });

  it("requires a first-hand visit", () => {
    const result = validateObservation(draft({ firstHand: false }), today);
    expect(result).toEqual({ ok: false, errors: ["notFirstHand"] });
  });

  it("rejects unknown answers", () => {
    const result = validateObservation(draft({ answers: { ramp: "maybe" } }), today);
    expect(result).toEqual({ ok: false, errors: ["invalidAnswer"] });
  });

  it("rejects future, impossible and too old dates", () => {
    expect(validateObservation(draft({ observedOn: "2026-12-15" }), today)).toEqual({
      ok: false,
      errors: ["futureDate"],
    });
    expect(validateObservation(draft({ observedOn: "2026-02-30" }), today)).toEqual({
      ok: false,
      errors: ["invalidDate"],
    });
    expect(validateObservation(draft({ observedOn: "2025-12-13" }), today)).toEqual({
      ok: false,
      errors: ["tooOld"],
    });
    expect(validateObservation(draft({ observedOn: "2025-12-14" }), today).ok).toBe(true);
  });

  it("trims the note and photo description, keeping empty ones as null", () => {
    const result = validateObservation(draft({ note: "  Rampe raide  ", photoAlt: " " }), today);
    expect(result.ok && result.value.note).toBe("Rampe raide");
    expect(result.ok && result.value.photoAlt).toBeNull();
  });

  it("limits note and photo description length", () => {
    const result = validateObservation(
      draft({ note: "x".repeat(1001), photoAlt: "x".repeat(201) }),
      today,
    );
    expect(result).toEqual({ ok: false, errors: ["noteTooLong", "photoAltTooLong"] });
  });
});

describe("dates", () => {
  it("uses the date in Tunis", () => {
    // 23:30 UTC on 31 December is already 1 January in Tunis (UTC+1).
    expect(todayInTunis(new Date("2026-12-31T23:30:00Z"))).toBe("2027-01-01");
  });

  it("accepts only real calendar dates", () => {
    expect(isIsoDate("2028-02-29")).toBe(true);
    expect(isIsoDate("2026-02-29")).toBe(false);
    expect(isIsoDate("14/12/2026")).toBe(false);
  });
});

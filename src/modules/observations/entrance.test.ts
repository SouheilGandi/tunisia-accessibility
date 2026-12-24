import { describe, expect, it } from "vitest";
import { hasEntranceDetails, noEntranceDetails, readEntrance, storeEntrance } from "./entrance";
import { validateObservation, type ObservationDraft } from "./observation";

const today = "2026-12-24";
const validate = (answer: string, entrance: ObservationDraft["entrance"]) =>
  validateObservation(
    {
      answers: { stepFreeEntrance: answer, doorWidth: "yes" },
      entrance,
      observedOn: today,
      note: "",
      photoAlt: "",
      firstHand: true,
    },
    today,
  );

describe("entrance details", () => {
  it.each(["partly", "no"])("are kept when the entrance is %s", (answer) => {
    const result = validate(answer, { steps: "two", ramp: "portable" });
    expect(result.ok && result.value.entrance).toEqual({ steps: "two", ramp: "portable" });
  });

  it.each(["yes", "notChecked"])("are dropped when the entrance is %s", (answer) => {
    const result = validate(answer, { steps: "two", ramp: "portable" });
    expect(result.ok && result.value.entrance).toEqual(noEntranceDetails);
  });

  it("are optional, and stay unknown when left out", () => {
    const result = validate("no", { steps: "", ramp: undefined });
    expect(result.ok && result.value.entrance).toEqual(noEntranceDetails);
    expect(hasEntranceDetails(noEntranceDetails)).toBe(false);
  });

  it("reject unknown values", () => {
    expect(validate("no", { steps: "seven", ramp: "" })).toEqual({ ok: false, errors: ["invalidAnswer"] });
  });

  it("survive storage, and older observations read as unknown", () => {
    const details = { steps: "threePlus", ramp: "none" } as const;
    expect(readEntrance({ stepFreeEntrance: "no", ...storeEntrance(details) })).toEqual(details);
    // "ramp" was a checklist item before ADR 0024; it is not read here.
    expect(readEntrance({ stepFreeEntrance: "no", ramp: "yes" })).toEqual(noEntranceDetails);
  });
});

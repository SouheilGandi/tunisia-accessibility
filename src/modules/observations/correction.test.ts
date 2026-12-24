import { describe, expect, it } from "vitest";
import { correctionBlock, earliestCorrectedOn } from "./correction";
import { validateObservation } from "./observation";

describe("correctionBlock", () => {
  it("allows correcting an observation nobody has confirmed", () => {
    expect(correctionBlock({ hidden: false, confirmationCount: 0 })).toBeNull();
  });

  it("locks an observation once someone confirmed it", () => {
    expect(correctionBlock({ hidden: false, confirmationCount: 1 })).toBe("confirmed");
  });

  it("locks a hidden observation, confirmed or not", () => {
    expect(correctionBlock({ hidden: true, confirmationCount: 0 })).toBe("hidden");
    expect(correctionBlock({ hidden: true, confirmationCount: 2 })).toBe("hidden");
  });
});

describe("earliestCorrectedOn", () => {
  const today = "2026-12-24";
  const draft = { answers: { doorWidth: "yes" }, note: "", photoAlt: "", firstHand: true };

  it("uses the same 12-month limit as a new observation", () => {
    expect(earliestCorrectedOn(today, "2026-06-01")).toBe("2025-12-24");
  });

  it("lets an older observation keep its own date, but not an earlier one", () => {
    const earliest = earliestCorrectedOn(today, "2025-10-01");
    expect(earliest).toBe("2025-10-01");
    expect(validateObservation({ ...draft, observedOn: "2025-10-01" }, today, earliest).ok).toBe(true);
    expect(validateObservation({ ...draft, observedOn: "2025-09-30" }, today, earliest)).toEqual({
      ok: false,
      errors: ["tooOld"],
    });
  });
});

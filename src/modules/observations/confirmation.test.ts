import { describe, expect, it } from "vitest";
import { validateConfirmation, type ConfirmationContext } from "./confirmation";

const today = "2026-12-14";
const context: ConfirmationContext = {
  observationAuthorId: "author",
  observedOn: "2026-11-01",
  userId: "visitor",
  alreadyConfirmed: false,
};

describe("validateConfirmation", () => {
  it("accepts a dated visit on or after the observation", () => {
    expect(validateConfirmation(context, "2026-11-01", today)).toEqual({ ok: true, value: "2026-11-01" });
    expect(validateConfirmation(context, "2026-12-14", today).ok).toBe(true);
  });

  it("does not let authors confirm their own observation", () => {
    const own = { ...context, userId: "author" };
    expect(validateConfirmation(own, "2026-12-01", today)).toEqual({
      ok: false,
      errors: ["ownObservation"],
    });
  });

  it("allows one confirmation per contributor", () => {
    expect(validateConfirmation({ ...context, alreadyConfirmed: true }, "2026-12-01", today)).toEqual({
      ok: false,
      errors: ["alreadyConfirmed"],
    });
  });

  it("rejects dates before the observation or in the future", () => {
    expect(validateConfirmation(context, "2026-10-31", today)).toEqual({
      ok: false,
      errors: ["beforeObservation"],
    });
    expect(validateConfirmation(context, "2026-12-15", today)).toEqual({
      ok: false,
      errors: ["futureDate"],
    });
  });
});

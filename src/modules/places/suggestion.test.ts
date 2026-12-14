import { describe, expect, it } from "vitest";
import { validatePlaceSuggestion, type PlaceSuggestionDraft } from "./suggestion";

const draft = (overrides: Partial<PlaceSuggestionDraft> = {}): PlaceSuggestionDraft => ({
  name: "Bureau de poste Lafayette",
  category: "government",
  address: "",
  lat: "36.81234567",
  lng: "10.18123456",
  ...overrides,
});

describe("validatePlaceSuggestion", () => {
  it("accepts a named place inside Greater Tunis and rounds its position", () => {
    expect(validatePlaceSuggestion(draft())).toEqual({
      ok: true,
      value: {
        name: "Bureau de poste Lafayette",
        category: "government",
        address: null,
        lat: 36.81235,
        lng: 10.18123,
      },
    });
  });

  it("requires a name, a known category and a position", () => {
    expect(validatePlaceSuggestion(draft({ name: " x ", category: "casino", lat: "", lng: "" }))).toEqual({
      ok: false,
      errors: ["nameTooShort", "invalidCategory", "noLocation"],
    });
  });

  it("rejects positions outside the pilot area", () => {
    // Sousse
    expect(validatePlaceSuggestion(draft({ lat: "35.8256", lng: "10.6369" }))).toEqual({
      ok: false,
      errors: ["outsideArea"],
    });
  });

  it("limits name and address length", () => {
    const result = validatePlaceSuggestion(draft({ name: "a".repeat(121), address: "b".repeat(201) }));
    expect(result).toEqual({ ok: false, errors: ["nameTooLong", "addressTooLong"] });
  });

  it("accepts Arabic names", () => {
    const result = validatePlaceSuggestion(draft({ name: "البلدية" }));
    expect(result.ok && result.value.name).toBe("البلدية");
  });
});

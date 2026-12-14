import { describe, expect, it } from "vitest";
import { pickLocale, safeReturnPath } from "./config";

describe("pickLocale", () => {
  it("defaults to French", () => {
    expect(pickLocale(null)).toBe("fr");
    expect(pickLocale("ar-TN,ar;q=0.9")).toBe("fr");
  });

  it("honours quality order", () => {
    expect(pickLocale("en-GB,en;q=0.9,fr;q=0.8")).toBe("en");
    expect(pickLocale("ar;q=1,fr;q=0.5,en;q=0.9")).toBe("en");
  });
});

describe("safeReturnPath", () => {
  it("keeps paths inside the locale", () => {
    expect(safeReturnPath("fr", "/fr/places/abc/observe")).toBe("/fr/places/abc/observe");
    expect(safeReturnPath("en", "/en?x=1")).toBe("/en?x=1");
  });

  it("falls back to the locale home for anything else", () => {
    const rejected = [
      "//evil.example",
      "/fr//evil.example",
      "/fr/\\evil.example",
      "https://evil.example",
      "/en/x",
      "/fr/a b",
      null,
    ];
    for (const raw of rejected) {
      expect(safeReturnPath("fr", raw)).toBe("/fr");
    }
  });
});

import { describe, expect, it } from "vitest";
import { isStale, staleAfter } from "./staleness";

const observedAt = new Date("2026-01-15T10:00:00Z");

describe("staleness", () => {
  it("keeps an observation current for 12 months", () => {
    expect(isStale(observedAt, new Date("2027-01-14T10:00:00Z"))).toBe(false);
    expect(isStale(observedAt, new Date("2027-01-15T10:00:00Z"))).toBe(true);
  });

  it("does not mutate the observation date", () => {
    const date = new Date(observedAt);
    staleAfter(date);
    expect(date.toISOString()).toBe(observedAt.toISOString());
  });
});

import { describe, expect, it } from "vitest";
import { isStale, staleAfter } from "./staleness";

const observedAt = new Date("2026-01-15T10:00:00Z");

describe("staleness", () => {
  it("keeps most features fresh for 12 months", () => {
    expect(isStale("ramp", observedAt, new Date("2027-01-14T10:00:00Z"))).toBe(false);
    expect(isStale("ramp", observedAt, new Date("2027-01-15T10:00:00Z"))).toBe(true);
  });

  it("marks lifts stale after 3 months", () => {
    expect(isStale("lift", observedAt, new Date("2026-04-14T10:00:00Z"))).toBe(false);
    expect(isStale("lift", observedAt, new Date("2026-04-15T10:00:00Z"))).toBe(true);
  });

  it("does not mutate the observation date", () => {
    const date = new Date(observedAt);
    staleAfter("lift", date);
    expect(date.toISOString()).toBe(observedAt.toISOString());
  });
});

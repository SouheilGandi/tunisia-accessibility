import { describe, expect, it } from "vitest";
import { emptyAnswers } from "./observation";
import { summarizeFeatures, type ObservationFacts } from "./summary";

const now = new Date("2026-12-14T12:00:00Z");

function observation(
  id: string,
  observedOn: string,
  answers: Partial<ObservationFacts["answers"]>,
  confirmedOn: string[] = [],
): ObservationFacts {
  return { id, observedOn, answers: { ...emptyAnswers(), ...answers }, confirmedOn };
}

const byFeature = (observations: ObservationFacts[]) =>
  Object.fromEntries(summarizeFeatures(observations, now).map((s) => [s.feature, s]));

describe("summarizeFeatures", () => {
  it("leaves features nobody checked as unknown", () => {
    const summary = byFeature([observation("a", "2026-12-01", { ramp: "yes" })]);
    expect(summary.ramp.reports).toHaveLength(1);
    expect(summary.accessibleToilet.reports).toEqual([]);
    expect(summary.accessibleToilet.conflicting).toBe(false);
  });

  it("lists the most recently seen report first", () => {
    const summary = byFeature([
      observation("old", "2026-06-01", { ramp: "no" }),
      observation("new", "2026-11-01", { ramp: "yes" }),
    ]);
    expect(summary.ramp.reports.map((r) => r.observationId)).toEqual(["new", "old"]);
  });

  it("flags current reports that disagree, keeping both", () => {
    const summary = byFeature([
      observation("a", "2026-11-01", { stepFreeEntrance: "yes" }),
      observation("b", "2026-12-01", { stepFreeEntrance: "no" }),
    ]);
    expect(summary.stepFreeEntrance.conflicting).toBe(true);
    expect(summary.stepFreeEntrance.reports).toHaveLength(2);
  });

  it("does not count a stale report as a conflict, but still lists it", () => {
    const summary = byFeature([
      observation("a", "2026-08-01", { lift: "no" }),
      observation("b", "2026-12-01", { lift: "yes" }),
    ]);
    expect(summary.lift.conflicting).toBe(false);
    expect(summary.lift.reports.map((r) => [r.observationId, r.stale])).toEqual([
      ["b", false],
      ["a", true],
    ]);
  });

  it("treats a confirmation as a fresh first-hand date", () => {
    const summary = byFeature([observation("a", "2026-08-01", { lift: "yes" }, ["2026-12-10"])]);
    expect(summary.lift.reports[0]).toMatchObject({ lastSeenOn: "2026-12-10", stale: false });
  });
});

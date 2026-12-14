import { describe, expect, it } from "vitest";
import { emptyAnswers } from "./observation";
import { answerCounts, featureState, summarizeFeatures, type ObservationFacts } from "./summary";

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
    const summary = byFeature([observation("a", "2026-12-01", { doorWidth: "yes" })]);
    expect(summary.doorWidth.reports).toHaveLength(1);
    expect(summary.accessibleToilet.reports).toEqual([]);
    expect(summary.accessibleToilet.conflicting).toBe(false);
  });

  it("lists the most recently seen report first", () => {
    const summary = byFeature([
      observation("old", "2026-06-01", { doorWidth: "no" }),
      observation("new", "2026-11-01", { doorWidth: "yes" }),
    ]);
    expect(summary.doorWidth.reports.map((r) => r.observationId)).toEqual(["new", "old"]);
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
      observation("a", "2025-11-01", { interiorCirculation: "no" }),
      observation("b", "2026-12-01", { interiorCirculation: "yes" }),
    ]);
    expect(summary.interiorCirculation.conflicting).toBe(false);
    expect(summary.interiorCirculation.reports.map((r) => [r.observationId, r.stale])).toEqual([
      ["b", false],
      ["a", true],
    ]);
  });

  it("treats a confirmation as a fresh first-hand date", () => {
    const summary = byFeature([observation("a", "2025-08-01", { parking: "yes" }, ["2026-12-10"])]);
    expect(summary.parking.reports[0]).toMatchObject({ lastSeenOn: "2026-12-10", stale: false });
  });
});

describe("featureState", () => {
  it("shows unknown, the latest answer, or mixed when current reports disagree", () => {
    const summary = byFeature([
      observation("a", "2026-11-01", { stepFreeEntrance: "yes", parking: "no" }),
      observation("b", "2026-12-01", { stepFreeEntrance: "no", parking: "no" }),
    ]);
    expect(featureState(summary.doorWidth)).toBe("unknown");
    expect(featureState(summary.parking)).toBe("no");
    expect(featureState(summary.stepFreeEntrance)).toBe("mixed");
  });

  it("is not mixed when only a stale report disagrees", () => {
    const summary = byFeature([
      observation("old", "2025-06-01", { parking: "no" }),
      observation("new", "2026-12-01", { parking: "yes" }),
    ]);
    expect(featureState(summary.parking)).toBe("yes");
  });
});

describe("answerCounts", () => {
  it("counts each answer in a fixed order and leaves out zeros", () => {
    const summary = byFeature([
      observation("a", "2026-10-01", { accessibleToilet: "partly" }),
      observation("b", "2026-11-01", { accessibleToilet: "yes" }),
      observation("c", "2026-12-01", { accessibleToilet: "yes" }),
    ]);
    expect(answerCounts(summary.accessibleToilet.reports)).toEqual([
      { answer: "yes", count: 2 },
      { answer: "partly", count: 1 },
    ]);
  });
});

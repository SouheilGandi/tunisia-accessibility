import { describe, expect, it } from "vitest";
import { filterByNeeds, parseNeeds } from "./needs";
import { emptyAnswers, type Answers } from "./observation";
import type { ObservationFacts } from "./summary";

const now = new Date("2026-12-24T12:00:00Z");
const seen = (observedOn: string, answers: Partial<Answers>, confirmedOn: string[] = []): ObservationFacts => ({
  id: observedOn,
  observedOn,
  answers: { ...emptyAnswers(), ...answers },
  confirmedOn,
});
const filter = (observations: ObservationFacts[], needs: Parameters<typeof filterByNeeds>[2]) =>
  filterByNeeds([{ place: "P", observations }], 10, needs, now);

describe("parseNeeds", () => {
  it("keeps known items once, in checklist order", () => {
    expect(parseNeeds(["accessibleToilet,stepFreeEntrance", "accessibleToilet", "score"])).toEqual([
      "stepFreeEntrance",
      "accessibleToilet",
    ]);
    expect(parseNeeds(undefined)).toEqual([]);
    expect(parseNeeds(null)).toEqual([]);
  });
});

describe("filterByNeeds", () => {
  it("matches a reported yes and counts everything else as unknown", () => {
    const result = filter([seen("2026-12-01", { parking: "yes" })], ["parking"]);
    expect(result.matches).toEqual([
      {
        place: "P",
        observationCount: 1,
        needs: [{ feature: "parking", state: "yes", lastSeenOn: "2026-12-01", stale: false }],
      },
    ]);
    expect(result).toMatchObject({ ruledOut: 0, unknown: 9 });
  });

  it("never treats an unchecked item as a match", () => {
    const result = filter([seen("2026-12-01", { parking: "yes" })], ["parking", "accessibleToilet"]);
    expect(result).toEqual({ matches: [], ruledOut: 0, unknown: 10 });
  });

  it.each(["no", "partly"] as const)("rules out a place reported as %s", (answer) => {
    expect(filter([seen("2026-12-01", { parking: answer })], ["parking"])).toEqual({
      matches: [],
      ruledOut: 1,
      unknown: 9,
    });
  });

  it("keeps a place where recent reports disagree, marked as mixed", () => {
    const result = filter(
      [seen("2026-12-10", { parking: "no" }), seen("2026-11-01", { parking: "yes" })],
      ["parking"],
    );
    expect(result.matches[0].needs[0]).toMatchObject({ state: "mixed", lastSeenOn: "2026-11-01" });
  });

  it("does not match a disagreement without any recent yes", () => {
    const result = filter(
      [
        seen("2026-12-10", { parking: "no" }),
        seen("2026-11-01", { parking: "partly" }),
        seen("2025-01-01", { parking: "yes" }),
      ],
      ["parking"],
    );
    expect(result).toMatchObject({ matches: [], ruledOut: 1 });
  });

  it("lets a recent no outweigh an outdated yes", () => {
    const result = filter(
      [seen("2026-12-10", { parking: "no" }), seen("2025-01-01", { parking: "yes" })],
      ["parking"],
    );
    expect(result.matches).toEqual([]);
  });

  it("keeps an outdated yes, labelled, until a confirmation renews it", () => {
    const old = { parking: "yes" } as const;
    expect(filter([seen("2025-01-01", old)], ["parking"]).matches[0].needs[0].stale).toBe(true);
    expect(filter([seen("2025-01-01", old, ["2026-12-20"])], ["parking"]).matches[0].needs[0]).toMatchObject({
      stale: false,
      lastSeenOn: "2026-12-20",
    });
  });
});

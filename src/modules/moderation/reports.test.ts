import { describe, expect, it } from "vitest";
import { groupReports, maxReportNoteLength, validateReport, type OpenReport } from "./reports";

describe("validateReport", () => {
  it("accepts a reason from the target's own list", () => {
    expect(validateReport({ target: "observation", reason: "privacy", note: "  " })).toEqual({
      ok: true,
      value: { reason: "privacy", note: null },
    });
    expect(validateReport({ target: "place", reason: "duplicate", note: " Same as the one next door " })).toEqual({
      ok: true,
      value: { reason: "duplicate", note: "Same as the one next door" },
    });
  });

  it("refuses a missing reason, or one meant for the other kind of target", () => {
    expect(validateReport({ target: "observation", reason: "", note: "" })).toEqual({
      ok: false,
      errors: ["reasonMissing"],
    });
    expect(validateReport({ target: "observation", reason: "duplicate", note: "" })).toEqual({
      ok: false,
      errors: ["reasonMissing"],
    });
  });

  it("asks for a note when the reason is 'other'", () => {
    expect(validateReport({ target: "place", reason: "other", note: "" })).toEqual({
      ok: false,
      errors: ["noteMissing"],
    });
  });

  it("limits the note's length", () => {
    const note = "a".repeat(maxReportNoteLength + 1);
    expect(validateReport({ target: "place", reason: "spam", note })).toEqual({
      ok: false,
      errors: ["noteTooLong"],
    });
  });
});

describe("groupReports", () => {
  const at = (day: number) => new Date(Date.UTC(2026, 11, day));
  const report = (targetId: string, reason: OpenReport["reason"], day: number, note: string | null = null) => ({
    targetId,
    reason,
    note,
    createdAt: at(day),
  });

  it("makes one entry per item, the longest waiting first", () => {
    const groups = groupReports([
      report("b", "spam", 5),
      report("a", "privacy", 3, "A face is visible"),
      report("b", "offensive", 2),
      report("b", "spam", 4, "Advert"),
    ]);
    expect(groups.map((g) => g.targetId)).toEqual(["b", "a"]);
    expect(groups[0]).toEqual({
      targetId: "b",
      reasons: [
        { reason: "spam", count: 2 },
        { reason: "offensive", count: 1 },
      ],
      notes: ["Advert"],
      total: 3,
      firstReportedAt: at(2),
    });
    expect(groups[1].notes).toEqual(["A face is visible"]);
  });

  it("returns nothing for no reports", () => {
    expect(groupReports([])).toEqual([]);
  });
});

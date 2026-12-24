import { describe, expect, it } from "vitest";
import { noEntranceDetails } from "../observations/entrance";
import { emptyAnswers } from "../observations/observation";
import {
  feedMaxShown,
  feedNoteLength,
  feedPageSize,
  parseNearMe,
  parseShown,
  roundCoordinate,
  toFeedEntry,
  truncateNote,
  type FeedObservation,
} from "./feed";

const now = new Date("2026-12-14T12:00:00Z");

function observation(overrides: Partial<FeedObservation> = {}): FeedObservation {
  return {
    id: "obs-1",
    placeId: "place-1",
    placeName: "Pharmacie Centre",
    placeCategory: "pharmacy",
    placeAddress: null,
    authorId: "user-1",
    authorName: "Amira",
    authorAvatar: "moon",
    observedOn: "2026-12-01",
    answers: emptyAnswers(),
    entrance: noEntranceDetails,
    note: null,
    photoId: null,
    photoSize: null,
    photoAlt: null,
    latestConfirmedOn: null,
    confirmationCount: 0,
    ...overrides,
  };
}

describe("parseShown", () => {
  it("defaults to one page", () => {
    expect(parseShown(undefined)).toBe(feedPageSize);
    expect(parseShown("")).toBe(feedPageSize);
    expect(parseShown("lots")).toBe(feedPageSize);
  });

  it("rounds down to whole pages, at least one", () => {
    expect(parseShown("40")).toBe(40);
    expect(parseShown("55")).toBe(40);
    expect(parseShown("3")).toBe(feedPageSize);
    expect(parseShown("-60")).toBe(feedPageSize);
  });

  it("never goes past the maximum", () => {
    expect(parseShown("100000")).toBe(feedMaxShown);
  });

  it("uses the first value when the parameter repeats", () => {
    expect(parseShown(["60", "20"])).toBe(60);
  });
});

describe("parseNearMe", () => {
  it("accepts a position and a radius from 1 to 10 km", () => {
    expect(parseNearMe({ lat: 36.8, lng: 10.18, radiusKm: 1 })).toEqual({
      lat: 36.8,
      lng: 10.18,
      radiusKm: 1,
      shown: feedPageSize,
    });
    expect(parseNearMe({ lat: 36.8, lng: 10.18, radiusKm: 10, shown: 40 })?.shown).toBe(40);
  });

  it("refuses radii outside the choices", () => {
    for (const radiusKm of [0, 11, 2.5, "3", null]) {
      expect(parseNearMe({ lat: 36.8, lng: 10.18, radiusKm })).toBeNull();
    }
  });

  it("refuses positions that are not coordinates", () => {
    expect(parseNearMe({ lat: 91, lng: 10, radiusKm: 3 })).toBeNull();
    expect(parseNearMe({ lat: 36, lng: -181, radiusKm: 3 })).toBeNull();
    expect(parseNearMe({ lat: Number.NaN, lng: 10, radiusKm: 3 })).toBeNull();
    expect(parseNearMe({ lat: "36.8", lng: 10, radiusKm: 3 })).toBeNull();
  });
});

describe("roundCoordinate", () => {
  it("keeps about 100 m of precision", () => {
    expect(roundCoordinate(36.806512)).toBe(36.807);
    expect(roundCoordinate(10.18149)).toBe(10.181);
  });
});

describe("truncateNote", () => {
  it("keeps short notes whole", () => {
    expect(truncateNote("  Rampe raide.  ")).toEqual({ text: "Rampe raide.", truncated: false });
  });

  it("cuts long notes at a word boundary", () => {
    const note = "mot ".repeat(200);
    const { text, truncated } = truncateNote(note);
    expect(truncated).toBe(true);
    expect(text.length).toBeLessThanOrEqual(feedNoteLength + 1);
    expect(text.endsWith("mot…")).toBe(true);
  });

  it("cuts a note without spaces at the limit", () => {
    const { text } = truncateNote("a".repeat(400), 10);
    expect(text).toBe(`${"a".repeat(10)}…`);
  });
});

describe("toFeedEntry", () => {
  it("lists every checklist item in order, unchecked ones as unknown", () => {
    const entry = toFeedEntry(
      observation({ answers: { ...emptyAnswers(), parking: "no", stepFreeEntrance: "partly" } }),
      now,
    );
    expect(entry.answers.map((a) => [a.feature, a.answer])).toEqual([
      ["stepFreeEntrance", "partly"],
      ["doorWidth", "notChecked"],
      ["interiorCirculation", "notChecked"],
      ["accessibleToilet", "notChecked"],
      ["parking", "no"],
    ]);
  });

  it("labels an observation stale after 12 months", () => {
    const old = toFeedEntry(observation({ observedOn: "2025-12-14" }), now);
    const recent = toFeedEntry(observation({ observedOn: "2025-12-15" }), now);
    expect([old.stale, recent.stale]).toEqual([true, false]);
  });

  it("treats a recent confirmation as a fresh visit", () => {
    const entry = toFeedEntry(
      observation({
        observedOn: "2025-07-01",
        latestConfirmedOn: "2026-12-01",
        confirmationCount: 3,
        answers: { ...emptyAnswers(), parking: "yes" },
      }),
      now,
    );
    expect(entry.stale).toBe(false);
    expect([entry.latestConfirmedOn, entry.confirmationCount]).toEqual(["2026-12-01", 3]);
  });

  it("shortens the note and keeps the photo details", () => {
    const entry = toFeedEntry(
      observation({ note: "x ".repeat(300), photoId: "p1", photoSize: 2048, photoAlt: "Rampe" }),
      now,
    );
    expect(entry.note?.truncated).toBe(true);
    expect(entry.photo).toEqual({ id: "p1", size: 2048, alt: "Rampe" });
  });

  it("shows the author's avatar, and none for a deleted account", () => {
    expect(toFeedEntry(observation(), now).authorAvatar).toBe("moon");
    expect(toFeedEntry(observation({ authorId: null, authorName: null }), now).authorAvatar).toBeNull();
  });
});

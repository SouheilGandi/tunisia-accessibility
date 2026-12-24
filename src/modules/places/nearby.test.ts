import { describe, expect, it } from "vitest";
import { displayMeters, parsePosition } from "./nearby";

describe("parsePosition", () => {
  it("rounds to about 10 m", () => {
    expect(parsePosition({ lat: 36.7994567, lng: 10.1804321 })).toEqual({ lat: 36.7995, lng: 10.1804 });
  });

  it.each([null, "36,10", {}, { lat: "36", lng: 10 }, { lat: Number.NaN, lng: 10 }, { lat: 91, lng: 10 }, { lat: 36, lng: 181 }])(
    "refuses %j",
    (input) => expect(parsePosition(input)).toBeNull(),
  );
});

it("shows distances in tens of metres, never 0", () => {
  expect([0, 12, 47, 296].map(displayMeters)).toEqual([10, 10, 50, 300]);
});

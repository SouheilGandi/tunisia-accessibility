import { describe, expect, it } from "vitest";
import { parseBBox } from "./area";
import { categorize } from "./categories";
import { overpassQuery, toPlaceInput } from "./osm";
import { normalizeQuery } from "./search";

describe("categorize", () => {
  it("maps known tags and ignores the rest", () => {
    expect(categorize({ amenity: "pharmacy" })).toBe("pharmacy");
    expect(categorize({ shop: "supermarket" })).toBe("shopping");
    expect(categorize({ amenity: "bench" })).toBeNull();
  });

  it("prefers amenity over other keys", () => {
    expect(categorize({ amenity: "cafe", tourism: "hotel" })).toBe("food");
  });
});

describe("toPlaceInput", () => {
  it("maps a node with French and Arabic names", () => {
    expect(
      toPlaceInput({
        type: "node",
        id: 42,
        lat: 36.8,
        lon: 10.18,
        tags: {
          amenity: "pharmacy",
          name: "صيدلية",
          "name:fr": "Pharmacie Centrale",
          "name:ar": "صيدلية",
          "addr:street": "Avenue Habib Bourguiba",
          "addr:housenumber": "12",
          "addr:city": "Tunis",
        },
      }),
    ).toEqual({
      osmType: "node",
      osmId: 42,
      name: "Pharmacie Centrale",
      nameAr: "صيدلية",
      category: "pharmacy",
      address: "12 Avenue Habib Bourguiba, Tunis",
      lng: 10.18,
      lat: 36.8,
    });
  });

  it("uses the centre of ways", () => {
    const place = toPlaceInput({
      type: "way",
      id: 7,
      center: { lat: 36.85, lon: 10.2 },
      tags: { amenity: "hospital", name: "Hôpital" },
    });
    expect(place).toMatchObject({ lat: 36.85, lng: 10.2, nameAr: null, address: null });
  });

  it("skips unnamed, uncategorised or unlocated elements", () => {
    expect(toPlaceInput({ type: "node", id: 1, lat: 1, lon: 1, tags: { amenity: "cafe" } })).toBeNull();
    expect(toPlaceInput({ type: "node", id: 1, lat: 1, lon: 1, tags: { name: "X" } })).toBeNull();
    expect(toPlaceInput({ type: "way", id: 1, tags: { amenity: "cafe", name: "X" } })).toBeNull();
  });
});

describe("overpassQuery", () => {
  it("uses south,west,north,east order", () => {
    expect(overpassQuery([9.85, 36.6, 10.45, 37.05])).toContain("(36.6,9.85,37.05,10.45)");
  });
});

describe("parseBBox", () => {
  it("accepts valid boxes and rejects bad ones", () => {
    expect(parseBBox("10.1,36.7,10.3,36.9")).toEqual([10.1, 36.7, 10.3, 36.9]);
    expect(parseBBox("10.3,36.7,10.1,36.9")).toBeNull();
    expect(parseBBox("a,b,c,d")).toBeNull();
    expect(parseBBox(null)).toBeNull();
  });
});

describe("normalizeQuery", () => {
  it("trims and rejects short queries", () => {
    expect(normalizeQuery("  clinique   pasteur ")).toBe("clinique pasteur");
    expect(normalizeQuery("a")).toBeNull();
    expect(normalizeQuery(undefined)).toBeNull();
  });
});

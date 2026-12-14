import type { Result } from "../observations/observation";
import { greaterTunis, type BBox } from "./area";
import { placeCategories, type PlaceCategory } from "./categories";

/**
 * A place suggested by a contributor because OpenStreetMap does not have it
 * yet. It is visible at once, labelled as a suggestion until a moderator
 * reviews it (GLOSSARY: Place suggestion).
 */
export interface PlaceSuggestionDraft {
  name: string;
  category: string;
  address: string;
  lat: string;
  lng: string;
}

export interface ValidPlaceSuggestion {
  name: string;
  category: PlaceCategory;
  address: string | null;
  lat: number;
  lng: number;
}

export type PlaceSuggestionError =
  | "nameTooShort"
  | "nameTooLong"
  | "invalidCategory"
  | "addressTooLong"
  | "noLocation"
  | "outsideArea";

export const placeNameLength = { min: 2, max: 120 } as const;
export const maxAddressLength = 200;

export function isInside([west, south, east, north]: BBox, lng: number, lat: number): boolean {
  return lng >= west && lng <= east && lat >= south && lat <= north;
}

const isCategory = (value: string): value is PlaceCategory =>
  (placeCategories as readonly string[]).includes(value);

const coordinate = (raw: string) => {
  const trimmed = raw.trim();
  if (trimmed === "") return null;
  const n = Number(trimmed);
  return Number.isFinite(n) ? n : null;
};

export function validatePlaceSuggestion(
  draft: PlaceSuggestionDraft,
): Result<ValidPlaceSuggestion, PlaceSuggestionError> {
  const errors: PlaceSuggestionError[] = [];

  const name = draft.name.normalize("NFC").trim().replace(/\s+/g, " ");
  const nameLength = [...name].length;
  if (nameLength < placeNameLength.min) errors.push("nameTooShort");
  else if (nameLength > placeNameLength.max) errors.push("nameTooLong");

  const category = draft.category.trim();
  if (!isCategory(category)) errors.push("invalidCategory");

  const address = draft.address.trim().replace(/\s+/g, " ");
  if (address.length > maxAddressLength) errors.push("addressTooLong");

  const lat = coordinate(draft.lat);
  const lng = coordinate(draft.lng);
  if (lat === null || lng === null) errors.push("noLocation");
  else if (!isInside(greaterTunis, lng, lat)) errors.push("outsideArea");

  if (errors.length > 0) return { ok: false, errors };
  return {
    ok: true,
    value: {
      name,
      category: category as PlaceCategory,
      address: address || null,
      // About 1 m precision is plenty for a building entrance.
      lat: Math.round(lat! * 1e5) / 1e5,
      lng: Math.round(lng! * 1e5) / 1e5,
    },
  };
}

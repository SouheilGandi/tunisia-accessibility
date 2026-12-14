/**
 * A small, stable set of place categories derived from OpenStreetMap tags.
 * Only these categories are imported for the pilot (ADR 0014).
 */
export const placeCategories = [
  "health",
  "pharmacy",
  "food",
  "shopping",
  "government",
  "education",
  "finance",
  "transport",
  "culture",
  "worship",
  "lodging",
  "leisure",
] as const;

export type PlaceCategory = (typeof placeCategories)[number];

type Tags = Readonly<Record<string, string | undefined>>;

const byTag: Record<string, Record<string, PlaceCategory>> = {
  amenity: {
    hospital: "health",
    clinic: "health",
    doctors: "health",
    dentist: "health",
    pharmacy: "pharmacy",
    restaurant: "food",
    cafe: "food",
    fast_food: "food",
    townhall: "government",
    post_office: "government",
    police: "government",
    courthouse: "government",
    school: "education",
    university: "education",
    college: "education",
    library: "education",
    bank: "finance",
    bus_station: "transport",
    cinema: "culture",
    theatre: "culture",
    arts_centre: "culture",
    place_of_worship: "worship",
  },
  shop: {
    supermarket: "shopping",
    mall: "shopping",
    department_store: "shopping",
  },
  office: { government: "government" },
  railway: { station: "transport" },
  public_transport: { station: "transport" },
  tourism: { museum: "culture", hotel: "lodging", gallery: "culture" },
  leisure: { park: "leisure", sports_centre: "leisure", stadium: "leisure" },
};

/** Tag keys checked in priority order, so an amenity wins over a shop. */
const keys = ["amenity", "shop", "office", "railway", "public_transport", "tourism", "leisure"];

export function categorize(tags: Tags): PlaceCategory | null {
  for (const key of keys) {
    const value = tags[key];
    const category = value ? byTag[key]?.[value] : undefined;
    if (category) return category;
  }
  return null;
}

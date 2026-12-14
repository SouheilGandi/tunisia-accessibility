import {
  bigint,
  geometry,
  index,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { user } from "./auth";

export const places = pgTable(
  "places",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    name: text("name").notNull(),
    nameAr: text("name_ar"),
    category: text("category").notNull(),
    address: text("address"),
    // WGS 84 point; x = longitude, y = latitude.
    location: geometry("location", { type: "point", mode: "xy", srid: 4326 }).notNull(),
    // "osm" for imported places (ODbL, ADR 0014), "contributor" for suggestions.
    source: text("source").notNull(),
    osmType: text("osm_type"),
    osmId: bigint("osm_id", { mode: "number" }),
    // Contributor suggestions: who added it, and when a moderator checked it.
    // Unreviewed suggestions are labelled on the place page.
    createdBy: text("created_by").references(() => user.id, { onDelete: "set null" }),
    reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
    // Set by a moderator for spam, duplicates and places that are gone
    // (ADR 0026). Hidden places, and their observations, are not shown.
    hiddenAt: timestamp("hidden_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("places_location_idx").using("gist", t.location),
    index("places_name_trgm_idx").using("gin", t.name.op("gin_trgm_ops")),
    uniqueIndex("places_osm_idx").on(t.osmType, t.osmId),
  ],
);

export type PlaceRow = typeof places.$inferSelect;

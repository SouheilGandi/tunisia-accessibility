import {
  customType,
  date,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import type { Answers } from "../../../modules/observations/observation";
import type { StoredEntrance } from "../../../modules/observations/entrance";
import { user } from "./auth";
import { places } from "./places";

const bytea = customType<{ data: Buffer; driverData: Buffer }>({
  dataType: () => "bytea",
});

// Observation photos live in the database for the pilot (ADR 0019): one less
// service to run, and nothing that pauses. EXIF and GPS are already stripped.
export const photos = pgTable("photos", {
  id: uuid("id").primaryKey().defaultRandom(),
  data: bytea("data").notNull(),
  contentType: text("content_type").notNull(),
  byteSize: integer("byte_size").notNull(),
  uploadedBy: text("uploaded_by").references(() => user.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

// A dated, first-hand checklist for one place (ADR 0012). Rows are never
// overwritten by later visits: conflicting observations stay side by side.
export const observations = pgTable(
  "observations",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    placeId: uuid("place_id")
      .notNull()
      .references(() => places.id, { onDelete: "cascade" }),
    // Kept if the account is deleted, shown as a former contributor.
    authorId: text("author_id").references(() => user.id, { onDelete: "set null" }),
    // Calendar date of the visit, in Tunis.
    observedOn: date("observed_on", { mode: "string" }).notNull(),
    // Every feature in src/modules/observations/features.ts, "notChecked" included.
    // plus the steps and ramp at the entrance (ADR 0028).
    answers: jsonb("answers").$type<Answers & Partial<StoredEntrance>>().notNull(),
    note: text("note"),
    photoId: uuid("photo_id").references(() => photos.id, { onDelete: "set null" }),
    photoAlt: text("photo_alt"),
    // Set by a moderator (ADR 0026). Hidden observations are kept but never
    // shown or counted; clearing it brings one back.
    hiddenAt: timestamp("hidden_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("observations_place_idx").on(t.placeId, t.observedOn),
    index("observations_created_idx").on(t.createdAt),
  ],
);

// "Confirm (I was there too)": another contributor's own dated visit.
export const confirmations = pgTable(
  "confirmations",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    observationId: uuid("observation_id")
      .notNull()
      .references(() => observations.id, { onDelete: "cascade" }),
    userId: text("user_id").references(() => user.id, { onDelete: "set null" }),
    confirmedOn: date("confirmed_on", { mode: "string" }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("confirmations_once_idx").on(t.observationId, t.userId)],
);

export type ObservationRow = typeof observations.$inferSelect;

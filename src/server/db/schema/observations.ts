import {
  date,
  index,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import type { Answers } from "../../../modules/observations/observation";
import { user } from "./auth";
import { places } from "./places";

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
    answers: jsonb("answers").$type<Answers>().notNull(),
    note: text("note"),
    // Object path in photo storage; EXIF and GPS already stripped.
    photoPath: text("photo_path"),
    photoAlt: text("photo_alt"),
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

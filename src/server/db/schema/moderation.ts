import { sql } from "drizzle-orm";
import { check, index, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";
import { user } from "./auth";
import { observations } from "./observations";
import { places } from "./places";

// A report sends one observation or one place to the moderation queue
// (ADR 0026). It stays open until a moderator resolves it; resolved reports
// are kept as a record of what was decided.
export const reports = pgTable(
  "reports",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    observationId: uuid("observation_id").references(() => observations.id, { onDelete: "cascade" }),
    placeId: uuid("place_id").references(() => places.id, { onDelete: "cascade" }),
    // One of the reasons in src/modules/moderation/reports.ts.
    reason: text("reason").notNull(),
    note: text("note"),
    // Null when the reporter was signed out, or deleted their account.
    reporterId: text("reporter_id").references(() => user.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    resolvedAt: timestamp("resolved_at", { withTimezone: true }),
    resolvedBy: text("resolved_by").references(() => user.id, { onDelete: "set null" }),
    // One of the resolutions in src/modules/moderation/reports.ts.
    resolution: text("resolution"),
  },
  (t) => [
    // Exactly one target: an observation or a place.
    check("reports_one_target", sql`num_nonnulls(${t.observationId}, ${t.placeId}) = 1`),
    index("reports_open_idx").on(t.createdAt).where(sql`${t.resolvedAt} is null`),
    index("reports_observation_idx").on(t.observationId),
    index("reports_place_idx").on(t.placeId),
  ],
);

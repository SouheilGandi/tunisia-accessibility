import { and, asc, eq, inArray, isNotNull, isNull, or, sql } from "drizzle-orm";
import type { IsoDate } from "@/modules/observations/dates";
import { readEntrance, type EntranceDetails } from "@/modules/observations/entrance";
import { normalizeAnswers, type Answers } from "@/modules/observations/observation";
import type { OpenReport, ReportReason, ReportTarget, Resolution } from "@/modules/moderation/reports";
import type { PlaceCategory } from "@/modules/places/categories";
import type { Database } from "@/server/db/client";
import { observations, photos, places, reports, user } from "@/server/db/schema";

export async function isModerator(db: Database, userId: string): Promise<boolean> {
  const [row] = await db
    .select({ isModerator: user.isModerator })
    .from(user)
    .where(eq(user.id, userId))
    .limit(1);
  return row?.isModerator ?? false;
}

/**
 * What a report is about, for the report page: the place, and for an
 * observation its author and visit date. Null if it does not exist or is
 * already hidden.
 */
export async function reportTargetSummary(db: Database, target: ReportTarget, id: string) {
  if (target === "place") {
    const [row] = await db
      .select({ placeId: places.id, placeName: places.name })
      .from(places)
      .where(and(eq(places.id, id), isNull(places.hiddenAt)))
      .limit(1);
    return row ? { ...row, authorName: null, observedOn: null } : null;
  }
  const [row] = await db
    .select({
      placeId: places.id,
      placeName: places.name,
      authorName: user.displayName,
      observedOn: observations.observedOn,
    })
    .from(observations)
    .innerJoin(places, eq(places.id, observations.placeId))
    .leftJoin(user, eq(user.id, observations.authorId))
    .where(and(eq(observations.id, id), isNull(observations.hiddenAt), isNull(places.hiddenAt)))
    .limit(1);
  return row ?? null;
}

export async function insertReport(
  db: Database,
  input: { target: ReportTarget; targetId: string; reason: ReportReason; note: string | null; reporterId: string | null },
): Promise<void> {
  await db.insert(reports).values({
    observationId: input.target === "observation" ? input.targetId : null,
    placeId: input.target === "place" ? input.targetId : null,
    reason: input.reason,
    note: input.note,
    reporterId: input.reporterId,
  });
}

/** Open reports on observations that are still shown, oldest first. */
export async function openObservationReports(db: Database): Promise<OpenReport[]> {
  const rows = await db
    .select({
      targetId: reports.observationId,
      reason: reports.reason,
      note: reports.note,
      createdAt: reports.createdAt,
    })
    .from(reports)
    .innerJoin(observations, eq(observations.id, reports.observationId))
    .innerJoin(places, eq(places.id, observations.placeId))
    .where(and(isNull(reports.resolvedAt), isNull(observations.hiddenAt), isNull(places.hiddenAt)))
    .orderBy(asc(reports.createdAt));
  return rows.map((r) => ({ ...r, targetId: r.targetId!, reason: r.reason as ReportReason }));
}

/** Open reports on places that are still shown, oldest first. */
export async function openPlaceReports(db: Database): Promise<OpenReport[]> {
  const rows = await db
    .select({ targetId: reports.placeId, reason: reports.reason, note: reports.note, createdAt: reports.createdAt })
    .from(reports)
    .innerJoin(places, eq(places.id, reports.placeId))
    .where(and(isNull(reports.resolvedAt), isNull(places.hiddenAt)))
    .orderBy(asc(reports.createdAt));
  return rows.map((r) => ({ ...r, targetId: r.targetId!, reason: r.reason as ReportReason }));
}

export interface ModerationObservation {
  id: string;
  placeId: string;
  placeName: string;
  authorName: string | null;
  observedOn: IsoDate;
  answers: Answers;
  entrance: EntranceDetails;
  note: string | null;
  photoId: string | null;
  photoSize: number | null;
  photoAlt: string | null;
}

export async function observationsByIds(db: Database, ids: string[]): Promise<ModerationObservation[]> {
  if (ids.length === 0) return [];
  const rows = await db
    .select({
      id: observations.id,
      placeId: observations.placeId,
      placeName: places.name,
      authorName: user.displayName,
      observedOn: observations.observedOn,
      answers: observations.answers,
      note: observations.note,
      photoId: observations.photoId,
      photoSize: photos.byteSize,
      photoAlt: observations.photoAlt,
    })
    .from(observations)
    .innerJoin(places, eq(places.id, observations.placeId))
    .leftJoin(user, eq(user.id, observations.authorId))
    .leftJoin(photos, eq(photos.id, observations.photoId))
    .where(inArray(observations.id, ids));
  return rows.map((row) => ({
    ...row,
    answers: normalizeAnswers(row.answers),
    entrance: readEntrance(row.answers),
  }));
}

export interface ModerationPlace {
  id: string;
  name: string;
  category: PlaceCategory;
  address: string | null;
  lng: number;
  lat: number;
  source: "osm" | "contributor";
  /** Pseudonym of the contributor who added it, for suggestions. */
  addedBy: string | null;
  createdAt: Date;
  /** A contributor suggestion no moderator has checked yet. */
  unreviewed: boolean;
}

/**
 * Places that need a look: those with open reports (`ids`) and contributor
 * suggestions not yet reviewed (ADR 0021), oldest first. Hidden places are left out.
 */
export async function placesToModerate(db: Database, ids: string[], limit = 100): Promise<ModerationPlace[]> {
  const rows = await db
    .select({
      id: places.id,
      name: places.name,
      category: places.category,
      address: places.address,
      location: places.location,
      source: places.source,
      addedBy: user.displayName,
      createdAt: places.createdAt,
      reviewedAt: places.reviewedAt,
    })
    .from(places)
    .leftJoin(user, eq(user.id, places.createdBy))
    .where(
      and(
        isNull(places.hiddenAt),
        or(
          ids.length > 0 ? inArray(places.id, ids) : sql`false`,
          and(eq(places.source, "contributor"), isNull(places.reviewedAt)),
        ),
      ),
    )
    .orderBy(asc(places.createdAt))
    .limit(limit);
  return rows.map(({ location, reviewedAt, ...row }) => ({
    ...row,
    category: row.category as PlaceCategory,
    source: row.source as ModerationPlace["source"],
    lng: location.x,
    lat: location.y,
    unreviewed: row.source === "contributor" && reviewedAt === null,
  }));
}

/** Closes every open report on one observation or place with the moderator's decision. */
export async function resolveReports(
  db: Database,
  target: ReportTarget,
  targetId: string,
  resolution: Resolution,
  moderatorId: string,
): Promise<void> {
  await db
    .update(reports)
    .set({ resolvedAt: new Date(), resolvedBy: moderatorId, resolution })
    .where(
      and(
        isNull(reports.resolvedAt),
        eq(target === "observation" ? reports.observationId : reports.placeId, targetId),
      ),
    );
}

/** Returns the observation's place, or null if there is no such observation. */
export async function hideObservation(db: Database, id: string): Promise<string | null> {
  const [row] = await db
    .update(observations)
    .set({ hiddenAt: new Date() })
    .where(and(eq(observations.id, id), isNull(observations.hiddenAt)))
    .returning({ placeId: observations.placeId });
  return row?.placeId ?? null;
}

/** Deletes an observation's photo for good. Returns the observation's place. */
export async function removeObservationPhoto(db: Database, id: string): Promise<string | null> {
  return db.transaction(async (tx) => {
    const [row] = await tx
      .select({ placeId: observations.placeId, photoId: observations.photoId })
      .from(observations)
      .where(eq(observations.id, id))
      .limit(1);
    if (!row) return null;
    await tx.update(observations).set({ photoId: null, photoAlt: null }).where(eq(observations.id, id));
    if (row.photoId) await tx.delete(photos).where(eq(photos.id, row.photoId));
    return row.placeId;
  });
}

/**
 * Hides a place, which also takes its observations off the feed, and closes
 * the open reports on those observations: there is nothing left to decide.
 */
export async function hidePlace(db: Database, id: string, moderatorId: string): Promise<boolean> {
  return db.transaction(async (tx) => {
    const hidden = await tx
      .update(places)
      .set({ hiddenAt: new Date() })
      .where(and(eq(places.id, id), isNull(places.hiddenAt)))
      .returning({ id: places.id });
    if (hidden.length === 0) return false;
    await tx
      .update(reports)
      .set({ resolvedAt: new Date(), resolvedBy: moderatorId, resolution: "hidden" })
      .where(
        and(
          isNull(reports.resolvedAt),
          or(
            eq(reports.placeId, id),
            inArray(
              reports.observationId,
              tx.select({ id: observations.id }).from(observations).where(eq(observations.placeId, id)),
            ),
          ),
        ),
      );
    return true;
  });
}

/** A moderator looked at the place and kept it: it is no longer labelled unreviewed. */
export async function markPlaceReviewed(db: Database, id: string): Promise<void> {
  await db
    .update(places)
    .set({ reviewedAt: new Date() })
    .where(and(eq(places.id, id), eq(places.source, "contributor"), isNull(places.reviewedAt)));
}

/** How many entries wait in the queue, for the link on the profile page. */
export async function queueSize(db: Database): Promise<number> {
  const [observationCount, placeRows] = await Promise.all([
    db
      .selectDistinct({ id: reports.observationId })
      .from(reports)
      .innerJoin(observations, eq(observations.id, reports.observationId))
      .innerJoin(places, eq(places.id, observations.placeId))
      .where(and(isNull(reports.resolvedAt), isNull(observations.hiddenAt), isNull(places.hiddenAt))),
    db
      .selectDistinct({ id: places.id })
      .from(places)
      .leftJoin(reports, and(eq(reports.placeId, places.id), isNull(reports.resolvedAt)))
      .where(
        and(
          isNull(places.hiddenAt),
          or(isNotNull(reports.id), and(eq(places.source, "contributor"), isNull(places.reviewedAt))),
        ),
      ),
  ]);
  return observationCount.length + placeRows.length;
}

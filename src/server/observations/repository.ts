import { and, count, desc, eq, gt, inArray, isNull, sql } from "drizzle-orm";
import type { FeedObservation } from "@/modules/feed/feed";
import { correctionBlock, type CorrectionBlock } from "@/modules/observations/correction";
import type { IsoDate } from "@/modules/observations/dates";
import { readEntrance, storeEntrance, type EntranceDetails } from "@/modules/observations/entrance";
import { normalizeAnswers, type Answers } from "@/modules/observations/observation";
import type { Database } from "@/server/db/client";
import { confirmations, observations, photos, places, user } from "@/server/db/schema";
import { savePhoto } from "@/server/photos";

export interface Confirmation {
  userId: string | null;
  confirmedOn: IsoDate;
}

export interface PlaceObservation {
  id: string;
  authorId: string | null;
  /** Null when the account was deleted. */
  authorName: string | null;
  authorAvatar: string | null;
  observedOn: IsoDate;
  answers: Answers;
  entrance: EntranceDetails;
  note: string | null;
  photoId: string | null;
  /** Photo size in bytes, so data-saver users can choose to load it. */
  photoSize: number | null;
  photoAlt: string | null;
  createdAt: string;
  confirmations: Confirmation[];
}

/** A place's observations, most recent visit first. */
export async function observationsForPlace(db: Database, placeId: string): Promise<PlaceObservation[]> {
  const rows = await db
    .select({
      id: observations.id,
      authorId: observations.authorId,
      authorName: user.displayName,
      authorAvatar: user.avatar,
      observedOn: observations.observedOn,
      answers: observations.answers,
      note: observations.note,
      photoId: observations.photoId,
      photoSize: photos.byteSize,
      photoAlt: observations.photoAlt,
      createdAt: observations.createdAt,
    })
    .from(observations)
    .leftJoin(user, eq(user.id, observations.authorId))
    .leftJoin(photos, eq(photos.id, observations.photoId))
    // Hidden by a moderator (ADR 0026): kept, never shown or counted.
    .where(and(eq(observations.placeId, placeId), isNull(observations.hiddenAt)))
    .orderBy(desc(observations.observedOn), desc(observations.createdAt));
  if (rows.length === 0) return [];

  const confirmationRows = await db
    .select({
      observationId: confirmations.observationId,
      userId: confirmations.userId,
      confirmedOn: confirmations.confirmedOn,
    })
    .from(confirmations)
    .where(inArray(confirmations.observationId, rows.map((r) => r.id)))
    .orderBy(desc(confirmations.confirmedOn));

  return rows.map((row) => ({
    ...row,
    answers: normalizeAnswers(row.answers),
    entrance: readEntrance(row.answers),
    createdAt: row.createdAt.toISOString(),
    confirmations: confirmationRows
      .filter((c) => c.observationId === row.id)
      .map(({ userId, confirmedOn }) => ({ userId, confirmedOn })),
  }));
}

/**
 * The newest posted observations, optionally only for places within
 * `near.meters` of a point. Fetches one extra row so the caller knows
 * whether there is more to show.
 */
export async function feedObservations(
  db: Database,
  { limit, near }: { limit: number; near?: { lat: number; lng: number; meters: number } },
): Promise<FeedObservation[]> {
  const point = near && sql`ST_SetSRID(ST_MakePoint(${near.lng}, ${near.lat}), 4326)`;
  const rows = await db
    .select({
      id: observations.id,
      placeId: observations.placeId,
      placeName: places.name,
      placeCategory: places.category,
      placeAddress: places.address,
      authorId: observations.authorId,
      authorName: user.displayName,
      authorAvatar: user.avatar,
      observedOn: observations.observedOn,
      answers: observations.answers,
      note: observations.note,
      photoId: observations.photoId,
      photoSize: photos.byteSize,
      photoAlt: observations.photoAlt,
      latestConfirmedOn: sql<string | null>`(
        select max(${confirmations.confirmedOn})::text from ${confirmations}
        where ${confirmations.observationId} = ${observations.id}
      )`,
      confirmationCount: sql<number>`(
        select count(*)::int from ${confirmations}
        where ${confirmations.observationId} = ${observations.id}
      )`,
    })
    .from(observations)
    .innerJoin(places, eq(places.id, observations.placeId))
    .leftJoin(user, eq(user.id, observations.authorId))
    .leftJoin(photos, eq(photos.id, observations.photoId))
    .where(
      and(
        isNull(observations.hiddenAt),
        isNull(places.hiddenAt),
        near && point
          ? sql`ST_DWithin(${places.location}::geography, ${point}::geography, ${near.meters})`
          : undefined,
      ),
    )
    .orderBy(desc(observations.createdAt), desc(observations.id))
    .limit(limit);
  return rows.map((row) => ({
    ...row,
    answers: normalizeAnswers(row.answers),
    entrance: readEntrance(row.answers),
  }));
}

export async function insertObservation(
  db: Database,
  input: {
    placeId: string;
    authorId: string;
    observedOn: IsoDate;
    answers: Answers;
    entrance: EntranceDetails;
    note: string | null;
    photoId: string | null;
    photoAlt: string | null;
  },
): Promise<string> {
  const { entrance, answers, ...rest } = input;
  const [row] = await db
    .insert(observations)
    .values({ ...rest, answers: { ...answers, ...storeEntrance(entrance) } })
    .returning({ id: observations.id });
  return row.id;
}

/** Observations by one contributor in the last 24 hours, for a flood limit. */
export async function recentObservationCount(db: Database, authorId: string): Promise<number> {
  const [row] = await db
    .select({ n: count() })
    .from(observations)
    .where(
      and(
        eq(observations.authorId, authorId),
        gt(observations.createdAt, sql`now() - interval '1 day'`),
      ),
    );
  return row.n;
}

export interface OwnObservation {
  id: string;
  placeId: string;
  placeName: string;
  observedOn: IsoDate;
  answers: Answers;
  entrance: EntranceDetails;
  note: string | null;
  photoId: string | null;
  photoSize: number | null;
  photoAlt: string | null;
  /** The latest "I was there too" date, if anyone confirmed it. */
  latestConfirmedOn: IsoDate | null;
  confirmationCount: number;
  /** The observation, or its place, was hidden by a moderator. */
  hidden: boolean;
}

/**
 * A contributor's own observations, newest posted first, hidden ones
 * included: they are still theirs to see and delete (ADR 0027).
 */
export async function ownObservations(
  db: Database,
  authorId: string,
  observationId?: string,
): Promise<OwnObservation[]> {
  const rows = await db
    .select({
      id: observations.id,
      placeId: observations.placeId,
      placeName: places.name,
      observedOn: observations.observedOn,
      answers: observations.answers,
      note: observations.note,
      photoId: observations.photoId,
      photoSize: photos.byteSize,
      photoAlt: observations.photoAlt,
      latestConfirmedOn: sql<string | null>`(
        select max(${confirmations.confirmedOn})::text from ${confirmations}
        where ${confirmations.observationId} = ${observations.id}
      )`,
      confirmationCount: sql<number>`(
        select count(*)::int from ${confirmations}
        where ${confirmations.observationId} = ${observations.id}
      )`,
      hidden: sql<boolean>`(${observations.hiddenAt} is not null or ${places.hiddenAt} is not null)`,
    })
    .from(observations)
    .innerJoin(places, eq(places.id, observations.placeId))
    .leftJoin(photos, eq(photos.id, observations.photoId))
    .where(
      and(
        eq(observations.authorId, authorId),
        observationId ? eq(observations.id, observationId) : undefined,
      ),
    )
    .orderBy(desc(observations.createdAt), desc(observations.id));
  return rows.map((row) => ({
    ...row,
    answers: normalizeAnswers(row.answers),
    entrance: readEntrance(row.answers),
  }));
}

/** What a correction does with the photo: leave it, take it off, or swap it. */
export type PhotoChange = "keep" | "remove" | { replaceWith: Uint8Array };

/**
 * Corrects a contributor's own observation, unless it is locked. The row is
 * locked first, so a confirmation arriving at the same moment either counts
 * here or waits until the correction is saved.
 */
export async function correctObservation(
  db: Database,
  input: {
    id: string;
    authorId: string;
    observedOn: IsoDate;
    answers: Answers;
    entrance: EntranceDetails;
    note: string | null;
    photoAlt: string | null;
    photo: PhotoChange;
  },
): Promise<{ placeId: string } | { block: CorrectionBlock | "notFound" }> {
  return db.transaction(async (tx) => {
    const [row] = await tx
      .select({
        placeId: observations.placeId,
        photoId: observations.photoId,
        hiddenAt: observations.hiddenAt,
        placeHiddenAt: places.hiddenAt,
      })
      .from(observations)
      .innerJoin(places, eq(places.id, observations.placeId))
      .where(and(eq(observations.id, input.id), eq(observations.authorId, input.authorId)))
      .for("update", { of: observations })
      .limit(1);
    if (!row) return { block: "notFound" };
    const [confirmed] = await tx
      .select({ n: count() })
      .from(confirmations)
      .where(eq(confirmations.observationId, input.id));
    const block = correctionBlock({
      hidden: row.hiddenAt !== null || row.placeHiddenAt !== null,
      confirmationCount: confirmed.n,
    });
    if (block) return { block };

    let photoId = row.photoId;
    if (input.photo === "remove") photoId = null;
    else if (input.photo !== "keep") photoId = await savePhoto(tx, input.photo.replaceWith, input.authorId);

    await tx
      .update(observations)
      .set({
        observedOn: input.observedOn,
        // Merged, so answers to items no longer asked (ADR 0024) are kept.
        answers: sql`${observations.answers} || ${JSON.stringify({ ...input.answers, ...storeEntrance(input.entrance) })}::jsonb`,
        note: input.note,
        photoId,
        photoAlt: photoId ? input.photoAlt : null,
      })
      .where(eq(observations.id, input.id));
    if (row.photoId && row.photoId !== photoId) await tx.delete(photos).where(eq(photos.id, row.photoId));
    return { placeId: row.placeId };
  });
}

/**
 * Deletes a contributor's own observation for good, with its photo, its
 * confirmations and any reports about it. Returns its place, or null if
 * there is no such observation of theirs.
 */
export async function deleteObservation(db: Database, id: string, authorId: string): Promise<string | null> {
  return db.transaction(async (tx) => {
    const [row] = await tx
      .delete(observations)
      .where(and(eq(observations.id, id), eq(observations.authorId, authorId)))
      .returning({ placeId: observations.placeId, photoId: observations.photoId });
    if (!row) return null;
    if (row.photoId) await tx.delete(photos).where(eq(photos.id, row.photoId));
    return row.placeId;
  });
}

export async function getObservationForConfirmation(
  db: Database,
  observationId: string,
  userId: string,
) {
  const [row] = await db
    .select({
      id: observations.id,
      placeId: observations.placeId,
      authorId: observations.authorId,
      observedOn: observations.observedOn,
      alreadyConfirmed: sql<boolean>`exists (
        select 1 from ${confirmations}
        where ${confirmations.observationId} = ${observations.id}
          and ${confirmations.userId} = ${userId}
      )`,
    })
    .from(observations)
    .where(and(eq(observations.id, observationId), isNull(observations.hiddenAt)))
    .limit(1);
  return row ?? null;
}

/** Returns false if this contributor already confirmed the observation. */
export async function insertConfirmation(
  db: Database,
  input: { observationId: string; userId: string; confirmedOn: IsoDate },
): Promise<boolean> {
  const inserted = await db
    .insert(confirmations)
    .values(input)
    .onConflictDoNothing()
    .returning({ id: confirmations.id });
  return inserted.length > 0;
}

/** Returns false if another contributor already uses this pseudonym. */
export async function setDisplayName(db: Database, userId: string, displayName: string) {
  try {
    await db
      .update(user)
      .set({ displayName, updatedAt: new Date() })
      .where(eq(user.id, userId));
    return true;
  } catch (error) {
    if (isUniqueViolation(error)) return false;
    throw error;
  }
}

function isUniqueViolation(error: unknown): boolean {
  // Drizzle wraps driver errors; the Postgres code may sit on the cause.
  for (let e = error; e && typeof e === "object"; e = (e as { cause?: unknown }).cause) {
    if ((e as { code?: string }).code === "23505") return true;
  }
  return false;
}

import { and, count, desc, eq, gt, inArray, sql } from "drizzle-orm";
import type { IsoDate } from "@/modules/observations/dates";
import { normalizeAnswers, type Answers } from "@/modules/observations/observation";
import type { Database } from "@/server/db/client";
import { confirmations, observations, photos, user } from "@/server/db/schema";

export interface Confirmation {
  userId: string | null;
  confirmedOn: IsoDate;
}

export interface PlaceObservation {
  id: string;
  authorId: string | null;
  /** Null when the account was deleted. */
  authorName: string | null;
  observedOn: IsoDate;
  answers: Answers;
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
    .where(eq(observations.placeId, placeId))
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
    createdAt: row.createdAt.toISOString(),
    confirmations: confirmationRows
      .filter((c) => c.observationId === row.id)
      .map(({ userId, confirmedOn }) => ({ userId, confirmedOn })),
  }));
}

export async function insertObservation(
  db: Database,
  input: {
    placeId: string;
    authorId: string;
    observedOn: IsoDate;
    answers: Answers;
    note: string | null;
    photoId: string | null;
    photoAlt: string | null;
  },
): Promise<string> {
  const [row] = await db.insert(observations).values(input).returning({ id: observations.id });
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
    .where(eq(observations.id, observationId))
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

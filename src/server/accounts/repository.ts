import { and, count, eq, gt, lt, sql } from "drizzle-orm";
import type { AttemptKind } from "@/modules/accounts/limits";
import type { Database } from "@/server/db/client";
import { authAttempts, confirmations, observations, photos, user, verification } from "@/server/db/schema";

/** The sign-in email for a pseudonym, ignoring case. Never shown to anyone. */
export async function emailForPseudonym(db: Database, pseudonym: string): Promise<string | null> {
  const [row] = await db
    .select({ email: user.email })
    .from(user)
    .where(sql`lower(${user.displayName}) = lower(${pseudonym})`)
    .limit(1);
  return row?.email ?? null;
}

export async function accountExists(db: Database, email: string): Promise<boolean> {
  const [row] = await db.select({ id: user.id }).from(user).where(eq(user.email, email)).limit(1);
  return Boolean(row);
}

export async function pseudonymTaken(db: Database, pseudonym: string): Promise<boolean> {
  return (await emailForPseudonym(db, pseudonym)) !== null;
}

/** A password reset by email code proves the address, as a confirmation would. */
export async function markEmailVerified(db: Database, email: string): Promise<void> {
  await db.update(user).set({ emailVerified: true, updatedAt: new Date() }).where(eq(user.email, email));
}

/**
 * Deletes an account with its sessions, password and pending email codes.
 * Observations and confirmations stay, without their author, unless
 * `withObservations` asks for them to go too, photos included (ADR 0032).
 */
export async function deleteAccount(
  db: Database,
  userId: string,
  { withObservations }: { withObservations: boolean },
): Promise<void> {
  await db.transaction(async (tx) => {
    if (withObservations) {
      await tx.delete(observations).where(eq(observations.authorId, userId));
      await tx.delete(confirmations).where(eq(confirmations.userId, userId));
      await tx.delete(photos).where(eq(photos.uploadedBy, userId));
    }
    const [deleted] = await tx.delete(user).where(eq(user.id, userId)).returning({ email: user.email });
    // Codes are filed under "<purpose>-otp-<email>".
    if (deleted) {
      await tx.delete(verification).where(sql`right(${verification.identifier}, ${deleted.email.length + 1}) = ${`-${deleted.email}`}`);
    }
  });
}

export async function setAvatar(db: Database, userId: string, avatar: string): Promise<void> {
  await db.update(user).set({ avatar, updatedAt: new Date() }).where(eq(user.id, userId));
}

export async function countAttempts(
  db: Database,
  kind: AttemptKind,
  key: string,
  windowMinutes: number,
): Promise<number> {
  const [row] = await db
    .select({ n: count() })
    .from(authAttempts)
    .where(
      and(
        eq(authAttempts.kind, kind),
        eq(authAttempts.key, key),
        gt(authAttempts.createdAt, sql`now() - make_interval(mins => ${windowMinutes})`),
      ),
    );
  return row.n;
}

export async function recordAttempts(db: Database, kind: AttemptKind, keys: string[]): Promise<void> {
  if (keys.length === 0) return;
  await db.insert(authAttempts).values(keys.map((key) => ({ kind, key })));
  // Every limit window is under a day; older rows serve no purpose.
  await db.delete(authAttempts).where(lt(authAttempts.createdAt, sql`now() - interval '1 day'`));
}

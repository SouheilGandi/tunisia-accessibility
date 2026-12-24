import { and, eq, sql } from "drizzle-orm";
import type { Database } from "@/server/db/client";
import { photos } from "@/server/db/schema";

/**
 * Observation photos are stored in Postgres for the pilot (ADR 0019) and
 * served by /api/photos/[id]. A photo never changes, so it can be cached
 * forever by browsers and the CDN, which keeps repeat views off the database.
 */
export { photoUrl } from "@/components/photo-url";

/** Saves an already stripped JPEG and returns its id. */
export async function savePhoto(db: Pick<Database, "insert">, bytes: Uint8Array, uploadedBy: string): Promise<string> {
  const [row] = await db
    .insert(photos)
    .values({
      data: Buffer.from(bytes),
      contentType: "image/jpeg",
      byteSize: bytes.byteLength,
      uploadedBy,
    })
    .returning({ id: photos.id });
  return row.id;
}

/** A photo, unless the observation it belongs to was hidden by a moderator (ADR 0026). */
export async function getPhoto(db: Database, id: string) {
  const [row] = await db
    .select({ data: photos.data, contentType: photos.contentType })
    .from(photos)
    .where(
      and(
        eq(photos.id, id),
        // Plain names: Drizzle may drop table names in a single-table query.
        sql`not exists (
          select 1 from observations
          where observations.photo_id = photos.id and observations.hidden_at is not null
        )`,
      ),
    )
    .limit(1);
  return row ?? null;
}

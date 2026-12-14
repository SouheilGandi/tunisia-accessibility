import { eq } from "drizzle-orm";
import type { Database } from "@/server/db/client";
import { photos } from "@/server/db/schema";

/**
 * Observation photos are stored in Postgres for the pilot (ADR 0019) and
 * served by /api/photos/[id]. A photo never changes, so it can be cached
 * forever by browsers and the CDN, which keeps repeat views off the database.
 */
export const photoUrl = (id: string) => `/api/photos/${id}`;

/** Saves an already stripped JPEG and returns its id. */
export async function savePhoto(db: Database, bytes: Uint8Array, uploadedBy: string): Promise<string> {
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

export async function getPhoto(db: Database, id: string) {
  const [row] = await db
    .select({ data: photos.data, contentType: photos.contentType })
    .from(photos)
    .where(eq(photos.id, id))
    .limit(1);
  return row ?? null;
}

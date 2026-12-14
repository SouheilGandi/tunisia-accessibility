import "server-only";
import { photoStorage } from "@/server/env";

/**
 * Observation photos live in a public Supabase Storage bucket (ADR 0011),
 * reached through its REST API so no SDK is needed. When storage is not
 * configured (local development, CI) the photo field is hidden.
 */
export function photosEnabled(): boolean {
  return photoStorage() !== null;
}

export function photoUrl(path: string): string | null {
  const storage = photoStorage();
  if (!storage) return null;
  return `${storage.url}/storage/v1/object/public/${storage.bucket}/${path}`;
}

/** Uploads an already stripped JPEG and returns its storage path. */
export async function uploadPhoto(bytes: Uint8Array<ArrayBuffer>): Promise<string> {
  const storage = photoStorage();
  if (!storage) throw new Error("Photo storage is not configured.");
  const path = `observations/${crypto.randomUUID()}.jpg`;
  const headers: Record<string, string> = {
    apikey: storage.key,
    "Content-Type": "image/jpeg",
    "Cache-Control": "max-age=31536000",
    "x-upsert": "false",
  };
  // Legacy service_role keys are JWTs and also go in Authorization;
  // newer sb_secret_ keys are accepted in the apikey header alone.
  if (storage.key.startsWith("eyJ")) headers.Authorization = `Bearer ${storage.key}`;
  const response = await fetch(`${storage.url}/storage/v1/object/${storage.bucket}/${path}`, {
    method: "POST",
    headers,
    body: bytes,
    signal: AbortSignal.timeout(15_000),
  });
  if (!response.ok) {
    throw new Error(`Photo upload failed with status ${response.status}.`);
  }
  return path;
}

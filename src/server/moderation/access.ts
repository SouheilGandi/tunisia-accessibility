import "server-only";
import { db } from "@/server/db/client";
import { readViewer, type Viewer } from "@/server/session";
import { isModerator } from "./repository";

/**
 * The signed-in moderator, or null. Read from the database on every call,
 * not from the session, so taking the role away works at once.
 */
export async function readModerator(): Promise<Viewer | null> {
  const viewer = await readViewer();
  if (!viewer) return null;
  return (await isModerator(db(), viewer.id)) ? viewer : null;
}

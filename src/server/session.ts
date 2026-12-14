import "server-only";
import { io } from "next/cache";
import { headers } from "next/headers";
import { cache } from "react";
import { auth } from "@/server/auth";

/** The signed-in contributor, narrowed to what pages may use. */
export interface Viewer {
  id: string;
  /** Public pseudonym; null until the contributor chooses one. */
  displayName: string | null;
  /** A ready-made avatar id; null until chosen (see avatarFor). */
  avatar: string | null;
}

/**
 * Reads the session on every call. Server actions use this: a page rendered
 * after an action's redirect shares the action's request, so a cached read
 * from before the change (a new pseudonym, say) would leak into it.
 */
export async function readViewer(): Promise<Viewer | null> {
  // Read the request first: it defers prerendering, so builds never need
  // the auth secrets that creating auth() validates.
  const requestHeaders = await headers();
  // With Partial Prefetching, headers() can resolve during a runtime
  // prerender, and getSession reads the clock to check expiry. io() keeps
  // that read out of every prerender; during a request it resolves at once.
  await io();
  const session = await auth().api.getSession({ headers: requestHeaders });
  if (!session) return null;
  const { id, displayName, avatar } = session.user as {
    id: string;
    displayName?: string | null;
    avatar?: string | null;
  };
  return { id, displayName: displayName ?? null, avatar: avatar ?? null };
}

/** For rendering: one session read per request. Must sit behind <Suspense>. */
export const getViewer = cache(readViewer);

/**
 * Ready-made avatars a contributor picks from (ADR 0023). There are no
 * uploads: a picture is often a face, which would undo the pseudonym, and
 * every upload would need moderation. Framework-free.
 */
export const avatarIds = [
  "jasmine",
  "olive",
  "sun",
  "moon",
  "star",
  "wave",
  "palm",
  "fish",
  "bird",
  "mountain",
  "cactus",
  "door",
] as const;

export type AvatarId = (typeof avatarIds)[number];

export function isAvatarId(value: unknown): value is AvatarId {
  return typeof value === "string" && (avatarIds as readonly string[]).includes(value);
}

/**
 * The contributor's avatar, or a stable stand-in for accounts that have not
 * picked one yet (Google sign-ups before they choose, older accounts).
 */
export function avatarFor(avatar: string | null | undefined, seed: string): AvatarId {
  if (isAvatarId(avatar)) return avatar;
  let hash = 0;
  for (const char of seed) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  return avatarIds[hash % avatarIds.length];
}

import type { AvatarId } from "@/modules/accounts/avatars";

/**
 * A contributor's ready-made avatar. Decorative: the pseudonym next to it
 * carries the meaning, so it has empty alt text.
 */
export function Avatar({ id, size = 24 }: { id: AvatarId; size?: number }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={`/avatars/${id}.svg`}
      alt=""
      width={size}
      height={size}
      className="inline-block shrink-0 rounded-full align-middle"
    />
  );
}

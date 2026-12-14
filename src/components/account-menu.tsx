import Link from "next/link";
import { signOut } from "@/app/[lang]/sign-in/actions";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries";
import { format } from "@/i18n/format";
import { avatarFor } from "@/modules/accounts/avatars";
import { getViewer } from "@/server/session";
import { Avatar } from "./avatar";

/** Reads the session, so it renders behind a <Suspense> boundary. */
export async function AccountMenu({ lang, dict }: { lang: Locale; dict: Dictionary }) {
  const viewer = await getViewer();
  if (!viewer) {
    return (
      <Link href={`/${lang}/sign-in`} className="tap-target underline">
        {dict.nav.signIn}
      </Link>
    );
  }
  return (
    <form action={signOut.bind(null, lang)} className="flex flex-wrap items-center gap-x-3">
      {viewer.displayName ? (
        <Link href={`/${lang}/pseudonym?next=/${lang}`} className="tap-target inline-flex items-center gap-2 underline">
          <Avatar id={avatarFor(viewer.avatar, viewer.id)} />
          {format(dict.nav.signedInAs, { name: viewer.displayName })}
        </Link>
      ) : (
        <Link href={`/${lang}/pseudonym`} className="tap-target underline">
          {dict.nav.account}
        </Link>
      )}
      <button type="submit" className="tap-target underline">
        {dict.nav.signOut}
      </button>
    </form>
  );
}

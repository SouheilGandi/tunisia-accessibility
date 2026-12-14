import Link from "next/link";
import { signOut } from "@/app/[lang]/sign-in/actions";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries";
import { format } from "@/i18n/format";
import { getViewer } from "@/server/session";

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
        <Link href={`/${lang}/pseudonym?next=/${lang}`} className="tap-target underline">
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

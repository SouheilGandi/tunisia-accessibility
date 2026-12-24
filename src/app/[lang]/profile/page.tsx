import { ClipboardList, LogOut, ShieldCheck } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { signOut } from "@/app/[lang]/sign-in/actions";
import { Avatar } from "@/components/avatar";
import { LanguageSwitch } from "@/components/language-switch";
import { isLocale, type Locale } from "@/i18n/config";
import { getDictionary, plural, type Dictionary } from "@/i18n/dictionaries";
import { avatarFor } from "@/modules/accounts/avatars";
import { db } from "@/server/db/client";
import { isModerator, queueSize } from "@/server/moderation/repository";
import { getViewer } from "@/server/session";

export async function generateMetadata({ params }: PageProps<"/[lang]/profile">): Promise<Metadata> {
  const { lang } = await params;
  if (!isLocale(lang)) return {};
  const dict = await getDictionary(lang);
  return { title: dict.profile.title, robots: { index: false } };
}

/** The tab bar's "Profile": the account, the language, and what this guide is. */
export default async function ProfilePage({ params }: PageProps<"/[lang]/profile">) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const dict = await getDictionary(lang);

  return (
    <main id="main" className="mx-auto w-full max-w-xl flex-1 pt-4">
      <h1 className="px-5 text-display font-bold">{dict.profile.title}</h1>
      <Suspense fallback={<div className="min-h-40" />}>
        <Account lang={lang} dict={dict} />
      </Suspense>

      <section aria-labelledby="language-heading" className="band mt-6 px-5 py-5">
        <h2 id="language-heading" className="text-title-s font-semibold">
          {dict.profile.languageHeading}
        </h2>
        <p className="mt-3">
          <Suspense fallback={<span className="chip">{dict.nav.switchTo}</span>}>
            <LanguageSwitch current={lang} label={dict.nav.switchTo} className="chip" />
          </Suspense>
        </p>
      </section>

      <section aria-labelledby="about-heading" className="band px-5 py-5">
        <h2 id="about-heading" className="text-title-s font-semibold">
          {dict.profile.aboutHeading}
        </h2>
        <p className="mt-2 font-semibold">{dict.home.heading}</p>
        <p className="mt-1 text-body-m text-ink-soft">{dict.home.intro}</p>
      </section>
    </main>
  );
}

/** Reads the session, so it renders behind a <Suspense> boundary. */
async function Account({ lang, dict }: { lang: Locale; dict: Dictionary }) {
  const viewer = await getViewer();
  if (!viewer) {
    return (
      <div className="space-y-3 px-5 pt-4">
        <p>{dict.profile.signedOutIntro}</p>
        <Link href={`/${lang}/sign-in`} className="btn btn-primary w-full">
          {dict.nav.signIn}
        </Link>
        <Link href={`/${lang}/sign-up`} className="btn btn-secondary w-full">
          {dict.signIn.createAccount}
        </Link>
      </div>
    );
  }
  return (
    <div className="space-y-4 px-5 pt-4">
      <div className="flex items-center gap-4">
        <Avatar id={avatarFor(viewer.avatar, viewer.id)} size={64} />
        <p className="text-title-m font-semibold">{viewer.displayName ?? dict.nav.account}</p>
      </div>
      <Link href={`/${lang}/pseudonym?next=/${lang}/profile`} className="btn btn-secondary w-full">
        {viewer.displayName ? dict.profile.edit : dict.profile.choosePseudonym}
      </Link>
      <Link href={`/${lang}/profile/observations`} className="btn btn-secondary w-full">
        <ClipboardList size={20} strokeWidth={2} aria-hidden="true" />
        {dict.ownObservations.title}
      </Link>
      {(await isModerator(db(), viewer.id)) && (
        <Link href={`/${lang}/moderation`} className="btn btn-secondary w-full">
          <ShieldCheck size={20} strokeWidth={2} aria-hidden="true" />
          {plural(lang, dict.moderation.link, await queueSize(db()))}
        </Link>
      )}
      <form action={signOut.bind(null, lang)}>
        <button type="submit" className="btn btn-secondary w-full">
          <LogOut size={20} strokeWidth={2} aria-hidden="true" />
          {dict.nav.signOut}
        </button>
      </form>
    </div>
  );
}

import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { PseudonymForm } from "@/components/pseudonym-form";
import { isLocale, safeReturnPath, type Locale } from "@/i18n/config";
import { avatarFor } from "@/modules/accounts/avatars";
import { getDictionary, type Dictionary } from "@/i18n/dictionaries";
import { getViewer } from "@/server/session";
import { savePseudonym } from "./actions";

export async function generateMetadata({ params }: PageProps<"/[lang]/pseudonym">): Promise<Metadata> {
  const { lang } = await params;
  if (!isLocale(lang)) return {};
  const dict = await getDictionary(lang);
  return { title: dict.pseudonym.profileTitle, robots: { index: false } };
}

export default async function PseudonymPage({ params, searchParams }: PageProps<"/[lang]/pseudonym">) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const dict = await getDictionary(lang);
  return (
    <main id="main" className="mx-auto w-full max-w-xl flex-1 px-5 pt-4 pb-8">
      <h1 className="text-title-l font-semibold">{dict.pseudonym.profileTitle}</h1>
      <p className="mt-3 text-body-l text-ink-soft">{dict.pseudonym.intro}</p>
      <Suspense>
        <Form lang={lang} dict={dict} searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function Form({
  lang,
  dict,
  searchParams,
}: {
  lang: Locale;
  dict: Dictionary;
  searchParams: PageProps<"/[lang]/pseudonym">["searchParams"];
}) {
  const { next } = await searchParams;
  const target = safeReturnPath(lang, next);
  const viewer = await getViewer();
  if (!viewer) {
    redirect(`/${lang}/sign-in?next=${encodeURIComponent(`/${lang}/pseudonym?next=${encodeURIComponent(target)}`)}`);
  }
  return (
    <PseudonymForm
      action={savePseudonym.bind(null, lang, target)}
      dict={dict.pseudonym}
      avatarNames={dict.avatars}
      current={viewer.displayName}
      currentAvatar={avatarFor(viewer.avatar, viewer.id)}
    />
  );
}

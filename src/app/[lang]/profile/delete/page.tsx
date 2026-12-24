import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { BackButton } from "@/components/top-bar";
import { isLocale, type Locale } from "@/i18n/config";
import { getDictionary, type Dictionary } from "@/i18n/dictionaries";
import { getViewer } from "@/server/session";
import { deleteAccount } from "./actions";

export async function generateMetadata({ params }: PageProps<"/[lang]/profile/delete">): Promise<Metadata> {
  const { lang } = await params;
  if (!isLocale(lang)) return {};
  const dict = await getDictionary(lang);
  return { title: dict.deleteAccount.title, robots: { index: false } };
}

export default async function DeleteAccountPage({ params }: PageProps<"/[lang]/profile/delete">) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const dict = await getDictionary(lang);
  return (
    <main id="main" className="mx-auto w-full max-w-xl flex-1 pb-8">
      <div className="flex h-12 items-center px-2">
        <BackButton fallback={`/${lang}/profile`} label={dict.nav.back} />
      </div>
      <div className="space-y-4 px-5">
        <h1 className="text-title-l font-semibold">{dict.deleteAccount.title}</h1>
        <Suspense>
          <Form lang={lang} dict={dict} />
        </Suspense>
      </div>
    </main>
  );
}

const checkbox = "mt-0.5 size-6 shrink-0 accent-[var(--ink)]";

async function Form({ lang, dict }: { lang: Locale; dict: Dictionary }) {
  const t = dict.deleteAccount;
  if (!(await getViewer())) {
    return (
      <>
        <p>{t.signInFirst}</p>
        <Link
          href={`/${lang}/sign-in?next=${encodeURIComponent(`/${lang}/profile/delete`)}`}
          className="btn btn-primary w-full"
        >
          {dict.nav.signIn}
        </Link>
      </>
    );
  }
  return (
    <form action={deleteAccount.bind(null, lang)} className="space-y-5">
      <p>{t.what}</p>
      <p>{t.observations}</p>
      <label className="flex cursor-pointer items-start gap-3">
        <input type="checkbox" name="withObservations" className={checkbox} />
        <span>{t.withObservations}</span>
      </label>
      <label className="flex cursor-pointer items-start gap-3">
        <input type="checkbox" name="understood" required className={checkbox} />
        <span>{t.understood}</span>
      </label>
      <button type="submit" className="btn btn-primary w-full">
        {t.submit}
      </button>
    </form>
  );
}

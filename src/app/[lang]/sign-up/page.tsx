import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { SignUpForm } from "@/components/account-forms";
import { isLocale, safeReturnPath, type Locale } from "@/i18n/config";
import { getDictionary, type Dictionary } from "@/i18n/dictionaries";
import { getViewer } from "@/server/session";
import { confirmEmail } from "../sign-in/actions";
import { signUp } from "./actions";

export async function generateMetadata({ params }: PageProps<"/[lang]/sign-up">): Promise<Metadata> {
  const { lang } = await params;
  if (!isLocale(lang)) return {};
  const dict = await getDictionary(lang);
  return { title: dict.signUp.title, robots: { index: false } };
}

export default async function SignUpPage({ params, searchParams }: PageProps<"/[lang]/sign-up">) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const dict = await getDictionary(lang);
  return (
    <main id="main" className="mx-auto w-full max-w-xl flex-1 px-5 pt-4 pb-8">
      <h1 className="text-title-l font-semibold">{dict.signUp.title}</h1>
      <p className="mt-3 text-body-l text-ink-soft">{dict.signUp.intro}</p>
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
  searchParams: PageProps<"/[lang]/sign-up">["searchParams"];
}) {
  const { next } = await searchParams;
  const target = safeReturnPath(lang, next);
  if (await getViewer()) redirect(target);
  return (
    <>
      <p className="mt-2">
        {dict.signUp.haveAccount}{" "}
        <Link href={`/${lang}/sign-in?next=${encodeURIComponent(target)}`} className="tap-target link">
          {dict.signIn.submit}
        </Link>
      </p>
      <SignUpForm
        action={signUp.bind(null, lang)}
        confirmAction={confirmEmail.bind(null, lang, target)}
        dict={dict.signUp}
        confirmDict={dict.confirmEmail}
        avatarNames={dict.avatars}
        showPasswordLabel={dict.signIn.showPassword}
      />
      <p className="mt-4">
        <Link href={`/${lang}/privacy`} className="tap-target link">
          {dict.privacy.title}
        </Link>
      </p>
    </>
  );
}

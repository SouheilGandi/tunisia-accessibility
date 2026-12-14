import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { SignInForm } from "@/components/account-forms";
import { isLocale, safeReturnPath, type Locale } from "@/i18n/config";
import { getDictionary, type Dictionary } from "@/i18n/dictionaries";
import { getViewer } from "@/server/session";
import { confirmEmail, passwordSignIn, signInWithGoogle } from "./actions";

export async function generateMetadata({ params }: PageProps<"/[lang]/sign-in">): Promise<Metadata> {
  const { lang } = await params;
  if (!isLocale(lang)) return {};
  const dict = await getDictionary(lang);
  return { title: dict.signIn.title, robots: { index: false } };
}

export default async function SignInPage({ params, searchParams }: PageProps<"/[lang]/sign-in">) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const dict = await getDictionary(lang);
  return (
    <main id="main" className="mx-auto w-full max-w-xl flex-1 px-5 pt-4 pb-8">
      <h1 className="text-title-l font-semibold">{dict.signIn.title}</h1>
      <p className="mt-3 text-body-l text-ink-soft">{dict.signIn.intro}</p>
      <Suspense>
        <SignInOptions lang={lang} dict={dict} searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function SignInOptions({
  lang,
  dict,
  searchParams,
}: {
  lang: Locale;
  dict: Dictionary;
  searchParams: PageProps<"/[lang]/sign-in">["searchParams"];
}) {
  const { next, error } = await searchParams;
  const target = safeReturnPath(lang, next);
  // Someone already signed in goes straight on.
  if (await getViewer()) redirect(target);
  const googleEnabled = Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);
  const withNext = (path: string) => `/${lang}/${path}?next=${encodeURIComponent(target)}`;

  return (
    <>
      {error === "google" && (
        <p role="alert" className="mt-4 font-semibold text-danger">
          {dict.signIn.errors.googleFailed}
        </p>
      )}
      {googleEnabled && (
        <>
          <form action={signInWithGoogle.bind(null, lang, target)} className="mt-6">
            <button type="submit" className="btn btn-secondary w-full">
              {dict.signIn.google}
            </button>
          </form>
          <p className="mt-4 text-body-m text-muted">{dict.signIn.or}</p>
        </>
      )}
      <SignInForm
        action={passwordSignIn.bind(null, lang, target)}
        confirmAction={confirmEmail.bind(null, lang, target)}
        dict={dict.signIn}
        confirmDict={dict.confirmEmail}
        forgotHref={withNext("forgot-password")}
      />
      <p className="mt-8 text-body-l">
        {dict.signIn.noAccount}{" "}
        <Link href={withNext("sign-up")} className="tap-target link">
          {dict.signIn.createAccount}
        </Link>
      </p>
    </>
  );
}

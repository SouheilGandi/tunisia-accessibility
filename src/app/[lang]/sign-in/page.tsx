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
    <main id="main" className="mx-auto w-full max-w-3xl flex-1 px-4 py-6">
      <h1 className="text-2xl font-bold">{dict.signIn.title}</h1>
      <p className="mt-3 text-lg">{dict.signIn.intro}</p>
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
        <p role="alert" className="mt-4 font-medium text-[#b3261e] dark:text-[#f2b8b5]">
          {dict.signIn.errors.googleFailed}
        </p>
      )}
      {googleEnabled && (
        <>
          <form action={signInWithGoogle.bind(null, lang, target)} className="mt-6">
            <button type="submit" className="min-h-11 rounded border-2 border-current px-5 text-lg font-medium">
              {dict.signIn.google}
            </button>
          </form>
          <p className="mt-4 opacity-80">{dict.signIn.or}</p>
        </>
      )}
      <SignInForm
        action={passwordSignIn.bind(null, lang, target)}
        confirmAction={confirmEmail.bind(null, lang, target)}
        dict={dict.signIn}
        confirmDict={dict.confirmEmail}
        forgotHref={withNext("forgot-password")}
      />
      <p className="mt-8 text-lg">
        {dict.signIn.noAccount}{" "}
        <Link href={withNext("sign-up")} className="tap-target font-medium underline">
          {dict.signIn.createAccount}
        </Link>
      </p>
    </>
  );
}

import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { ResetPasswordForm } from "@/components/account-forms";
import { isLocale, safeReturnPath, type Locale } from "@/i18n/config";
import { getDictionary, type Dictionary } from "@/i18n/dictionaries";
import { getViewer } from "@/server/session";
import { resetPassword } from "./actions";

export async function generateMetadata({ params }: PageProps<"/[lang]/forgot-password">): Promise<Metadata> {
  const { lang } = await params;
  if (!isLocale(lang)) return {};
  const dict = await getDictionary(lang);
  return { title: dict.forgotPassword.title, robots: { index: false } };
}

export default async function ForgotPasswordPage({ params, searchParams }: PageProps<"/[lang]/forgot-password">) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const dict = await getDictionary(lang);
  return (
    <main id="main" className="mx-auto w-full max-w-xl flex-1 px-5 pt-4 pb-8">
      <h1 className="text-title-l font-semibold">{dict.forgotPassword.title}</h1>
      <p className="mt-3 text-body-l text-ink-soft">{dict.forgotPassword.intro}</p>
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
  searchParams: PageProps<"/[lang]/forgot-password">["searchParams"];
}) {
  const { next } = await searchParams;
  const target = safeReturnPath(lang, next);
  if (await getViewer()) redirect(target);
  return (
    <ResetPasswordForm
      action={resetPassword.bind(null, lang, target)}
      dict={dict.forgotPassword}
      showPasswordLabel={dict.signIn.showPassword}
    />
  );
}

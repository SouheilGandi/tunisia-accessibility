"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { isLocale, type Locale } from "@/i18n/config";

export interface NotFoundStrings {
  title: string;
  body: string;
  toFeed: string;
  toSearch: string;
}

export function NotFoundView({ strings }: { strings: Record<string, NotFoundStrings> }) {
  const params = useParams<{ lang?: string }>();
  const lang: Locale = params.lang && isLocale(params.lang) ? params.lang : "fr";
  const t = strings[lang];
  return (
    <main id="main" className="mx-auto w-full max-w-xl flex-1 space-y-4 px-5 pt-8 pb-8">
      <h1 className="text-title-l font-semibold">{t.title}</h1>
      <p>{t.body}</p>
      <p>
        <Link href={`/${lang}`} className="btn btn-primary w-full">
          {t.toFeed}
        </Link>
      </p>
      <p>
        <Link href={`/${lang}/search`} className="btn btn-secondary w-full">
          {t.toSearch}
        </Link>
      </p>
    </main>
  );
}

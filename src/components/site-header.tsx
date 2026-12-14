import Link from "next/link";
import { Suspense } from "react";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries";
import { AccountMenu } from "./account-menu";
import { LanguageSwitch } from "./language-switch";

export function SiteHeader({ lang, dict }: { lang: Locale; dict: Dictionary }) {
  return (
    <header className="border-b border-black/10 px-4 py-2 dark:border-white/15">
      <div className="mx-auto flex max-w-3xl flex-wrap items-center justify-between gap-x-4">
        <Link href={`/${lang}`} className="tap-target text-lg font-semibold">
          {dict.meta.title}
        </Link>
        <nav aria-label={dict.nav.main}>
          <ul className="flex flex-wrap items-center gap-x-4">
            <li>
              <Link href={`/${lang}`} className="tap-target underline">
                {dict.nav.feed}
              </Link>
            </li>
            <li>
              <Link href={`/${lang}/map`} className="tap-target underline">
                {dict.nav.map}
              </Link>
            </li>
            <li>
              <Link href={`/${lang}/search`} className="tap-target underline">
                {dict.nav.search}
              </Link>
            </li>
            <li>
              <Suspense>
                <AccountMenu lang={lang} dict={dict} />
              </Suspense>
            </li>
            <li>
              <Suspense fallback={<span className="tap-target">{dict.nav.switchTo}</span>}>
                <LanguageSwitch current={lang} label={dict.nav.switchTo} />
              </Suspense>
            </li>
          </ul>
        </nav>
      </div>
    </header>
  );
}

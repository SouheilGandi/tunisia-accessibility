import Link from "next/link";
import { notFound } from "next/navigation";
import { isLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionaries";

export default async function HomePage({ params }: PageProps<"/[lang]">) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const dict = await getDictionary(lang);
  const otherLocale = lang === "fr" ? "en" : "fr";

  return (
    <>
      <header className="border-b border-black/10 px-4 py-3">
        <nav
          aria-label={dict.meta.title}
          className="mx-auto flex max-w-3xl items-center justify-between gap-4"
        >
          <span className="text-lg font-semibold">{dict.meta.title}</span>
          <Link
            href={`/${otherLocale}`}
            hrefLang={otherLocale}
            lang={otherLocale}
            className="tap-target underline"
          >
            {dict.nav.switchTo}
          </Link>
        </nav>
      </header>
      <main id="main" className="mx-auto w-full max-w-3xl flex-1 px-4 py-6">
        <h1 className="text-2xl font-bold">{dict.home.heading}</h1>
        <p className="mt-3 text-lg leading-relaxed">{dict.home.intro}</p>
        <section aria-labelledby="feed-heading" className="mt-8">
          <h2 id="feed-heading" className="text-xl font-semibold">
            {dict.nav.feed}
          </h2>
          <p className="mt-2">{dict.home.emptyFeed}</p>
        </section>
      </main>
    </>
  );
}

import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { PlaceList } from "@/components/place-list";
import { isLocale, type Locale } from "@/i18n/config";
import { format, getDictionary, type Dictionary } from "@/i18n/dictionaries";
import { osmUrl } from "@/modules/places/osm";
import { normalizeQuery } from "@/modules/places/search";
import { searchNominatim } from "@/server/places/nominatim";
import { searchPlaces } from "@/server/places/queries";

export async function generateMetadata({ params }: PageProps<"/[lang]/search">): Promise<Metadata> {
  const { lang } = await params;
  if (!isLocale(lang)) return {};
  const dict = await getDictionary(lang);
  return { title: dict.search.title };
}

export default async function SearchPage({ params, searchParams }: PageProps<"/[lang]/search">) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const dict = await getDictionary(lang);

  return (
    <main id="main" className="mx-auto w-full max-w-3xl flex-1 px-4 py-6">
      <h1 className="text-2xl font-bold">{dict.search.title}</h1>
      <Suspense fallback={<SearchForm dict={dict} lang={lang} />}>
        <Results lang={lang} dict={dict} searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

function SearchForm({ dict, lang, value = "" }: { dict: Dictionary; lang: Locale; value?: string }) {
  return (
    <form action={`/${lang}/search`} method="get" role="search" className="mt-4 flex flex-wrap gap-2">
      <label htmlFor="q" className="w-full font-medium">
        {dict.search.label}
      </label>
      <input
        id="q"
        name="q"
        type="search"
        defaultValue={value}
        placeholder={dict.search.placeholder}
        minLength={2}
        maxLength={100}
        required
        enterKeyHint="search"
        className="min-h-11 flex-1 rounded border border-black/40 px-3 text-lg dark:border-white/40"
      />
      <button
        type="submit"
        className="min-h-11 rounded bg-[#0b5394] px-5 text-lg font-medium text-white"
      >
        {dict.search.submit}
      </button>
    </form>
  );
}

async function Results({
  lang,
  dict,
  searchParams,
}: {
  lang: Locale;
  dict: Dictionary;
  searchParams: PageProps<"/[lang]/search">["searchParams"];
}) {
  const { q } = await searchParams;
  const raw = typeof q === "string" ? q : "";
  const query = normalizeQuery(raw);

  if (!query) {
    return (
      <>
        <SearchForm dict={dict} lang={lang} value={raw} />
        {raw && <p className="mt-4">{dict.search.tooShort}</p>}
      </>
    );
  }

  const places = await searchPlaces(query);
  // Fall back to Nominatim only when our own places have nothing (ADR 0013).
  const external = places.length === 0 ? await searchNominatim(query, lang) : [];

  return (
    <>
      <SearchForm dict={dict} lang={lang} value={raw} />
      <section aria-labelledby="results-heading" className="mt-6" aria-live="polite">
        <h2 id="results-heading" className="text-xl font-semibold">
          {format(dict.search.results, { query })}
        </h2>
        {places.length > 0 && <PlaceList places={places} lang={lang} dict={dict} />}
        {places.length === 0 && external.length === 0 && (
          <p className="mt-2">{format(dict.search.none, { query })}</p>
        )}
        <p className="mt-6">
          {dict.search.missing}{" "}
          <Link
            href={`/${lang}/places/new?name=${encodeURIComponent(query)}`}
            className="tap-target font-medium underline"
          >
            {dict.search.addPlace}
          </Link>
        </p>
        {external.length > 0 && (
          <>
            <h3 className="mt-4 text-lg font-semibold">{dict.search.external}</h3>
            <p className="text-sm opacity-80">{dict.search.externalHint}</p>
            <ul className="mt-2 divide-y divide-black/10 dark:divide-white/15">
              {external.map((item) => (
                <li key={`${item.osmType}/${item.osmId}`} className="py-3">
                  <span className="block text-lg font-medium">{item.name}</span>
                  <span className="block text-sm opacity-80">{item.displayName}</span>
                  <a
                    href={osmUrl(item.osmType, item.osmId)}
                    className="tap-target underline"
                    rel="noopener"
                  >
                    {dict.search.viewOnOsm}
                  </a>
                </li>
              ))}
            </ul>
          </>
        )}
      </section>
    </>
  );
}

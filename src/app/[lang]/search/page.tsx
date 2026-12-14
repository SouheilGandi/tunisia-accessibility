import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { PlaceList } from "@/components/place-list";
import { SearchField } from "@/components/search-field";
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
    <main id="main" className="mx-auto w-full max-w-xl flex-1 px-5 pt-4">
      <h1 className="text-display font-bold">{dict.search.title}</h1>
      {/* Outside <Suspense>: rendered once, so typing is never interrupted. */}
      <div className="mt-4">
        <SearchField
          action={`/${lang}/search`}
          id="q"
          label={dict.search.label}
          placeholder={dict.search.placeholder}
          prefill
          inputProps={{ minLength: 2, maxLength: 100, required: true }}
        >
          <button type="submit" className="btn btn-primary">
            {dict.search.submit}
          </button>
        </SearchField>
      </div>
      <Suspense>
        <Results lang={lang} dict={dict} searchParams={searchParams} />
      </Suspense>
    </main>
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
    return raw ? <p className="mt-4">{dict.search.tooShort}</p> : null;
  }

  const places = await searchPlaces(query);
  // Fall back to Nominatim only when our own places have nothing (ADR 0013).
  const external = places.length === 0 ? await searchNominatim(query, lang) : [];

  return (
    <>
      <section aria-labelledby="results-heading" className="mt-6" aria-live="polite">
        <h2 id="results-heading" className="text-title-m font-semibold">
          {format(dict.search.results, { query })}
        </h2>
        {places.length > 0 && <PlaceList places={places} lang={lang} dict={dict} />}
        {places.length === 0 && external.length === 0 && (
          <p className="mt-2">{format(dict.search.none, { query })}</p>
        )}
        <p className="mt-6">
          {dict.search.missing}{" "}
          <Link href={`/${lang}/places/new?name=${encodeURIComponent(query)}`} className="tap-target link">
            {dict.search.addPlace}
          </Link>
        </p>
        {external.length > 0 && (
          <>
            <h3 className="mt-6 text-title-s font-semibold">{dict.search.external}</h3>
            <p className="hint">{dict.search.externalHint}</p>
            <ul className="mt-2">
              {external.map((item) => (
                <li key={`${item.osmType}/${item.osmId}`} className="border-b border-line py-3">
                  <span className="block text-title-s font-semibold">{item.name}</span>
                  <span className="block text-body-m text-muted">{item.displayName}</span>
                  <a href={osmUrl(item.osmType, item.osmId)} className="tap-target link" rel="noopener">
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

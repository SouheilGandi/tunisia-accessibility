import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { NearbyPlaces } from "@/components/nearby-places";
import { PlaceList } from "@/components/place-list";
import { SearchField } from "@/components/search-field";
import { isLocale, type Locale } from "@/i18n/config";
import { format, getDictionary, type Dictionary } from "@/i18n/dictionaries";
import { normalizeQuery } from "@/modules/places/search";
import { searchPlaces } from "@/server/places/queries";

export async function generateMetadata({ params }: PageProps<"/[lang]/observe">): Promise<Metadata> {
  const { lang } = await params;
  if (!isLocale(lang)) return {};
  const dict = await getDictionary(lang);
  return { title: dict.choosePlace.title, robots: { index: false } };
}

/**
 * Where the tab bar's "Add" button leads: first choose the place you
 * visited, then fill in its checklist. Only our own places can be chosen;
 * a missing one can be added.
 */
export default async function ChoosePlacePage({ params, searchParams }: PageProps<"/[lang]/observe">) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const dict = await getDictionary(lang);

  return (
    <main id="main" className="mx-auto w-full max-w-xl flex-1 px-5 pt-4">
      <h1 className="text-title-l font-semibold">{dict.choosePlace.title}</h1>
      <p className="mt-2 text-body-m text-muted">{dict.choosePlace.intro}</p>
      <div className="mt-5">
        <NearbyPlaces lang={lang} labels={{ nearbyPlaces: dict.nearbyPlaces, categories: dict.categories }} />
      </div>
      <p className="mt-6 label">{dict.nearbyPlaces.orSearch}</p>
      <div className="mt-2">
        <SearchField
          action={`/${lang}/observe`}
          id="observe-q"
          label={dict.choosePlace.searchLabel}
          placeholder={dict.search.placeholder}
          prefill
          inputProps={{ minLength: 2, maxLength: 100, required: true }}
        >
          <button type="submit" className="btn btn-primary">
            {dict.search.submit}
          </button>
        </SearchField>
      </div>
      <p className="mt-3">
        <Link href={`/${lang}/map`} className="tap-target link">
          {dict.choosePlace.mapLink}
        </Link>
      </p>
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
  searchParams: PageProps<"/[lang]/observe">["searchParams"];
}) {
  const { q } = await searchParams;
  const raw = typeof q === "string" ? q : "";
  const query = normalizeQuery(raw);
  if (!query) return raw ? <p className="mt-4">{dict.search.tooShort}</p> : null;

  const places = await searchPlaces(query);
  return (
    <section aria-labelledby="choose-results-heading" className="mt-4" aria-live="polite">
      <h2 id="choose-results-heading" className="text-title-m font-semibold">
        {format(dict.search.results, { query })}
      </h2>
      {places.length > 0 ? (
        <PlaceList
          places={places}
          lang={lang}
          dict={dict}
          hrefFor={(place) => `/${lang}/places/${place.id}/observe`}
        />
      ) : (
        <p className="mt-2">{format(dict.search.none, { query })}</p>
      )}
      <p className="mt-6">
        {dict.search.missing}{" "}
        <Link href={`/${lang}/places/new?name=${encodeURIComponent(query)}`} className="tap-target link">
          {dict.search.addPlace}
        </Link>
      </p>
    </section>
  );
}

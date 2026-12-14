import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { isLocale, type Locale } from "@/i18n/config";
import { getDictionary, type Dictionary } from "@/i18n/dictionaries";
import { osmUrl } from "@/modules/places/osm";
import { getPlace } from "@/server/places/queries";

export async function generateMetadata({
  params,
}: PageProps<"/[lang]/places/[id]">): Promise<Metadata> {
  const { lang, id } = await params;
  if (!isLocale(lang)) return {};
  const [dict, place] = await Promise.all([getDictionary(lang), getPlace(id)]);
  if (!place) return { title: dict.place.notFound };
  const category = dict.categories[place.category];
  const description = [category, place.address, dict.place.noObservations]
    .filter(Boolean)
    .join(" · ");
  // Open Graph tags make shared links show a title and summary on
  // WhatsApp and Facebook.
  return {
    title: place.name,
    description,
    alternates: {
      canonical: `/${lang}/places/${place.id}`,
      languages: { fr: `/fr/places/${place.id}`, en: `/en/places/${place.id}` },
    },
    openGraph: {
      type: "website",
      title: place.name,
      description,
      siteName: dict.meta.title,
      locale: lang === "fr" ? "fr_TN" : "en",
    },
    twitter: { card: "summary", title: place.name, description },
  };
}

export default function PlacePage({ params }: PageProps<"/[lang]/places/[id]">) {
  return (
    <main id="main" className="mx-auto w-full max-w-3xl flex-1 px-4 py-6">
      <Suspense>
        <PlaceDetails params={params} />
      </Suspense>
    </main>
  );
}

async function PlaceDetails({ params }: { params: PageProps<"/[lang]/places/[id]">["params"] }) {
  const { lang, id } = await params;
  if (!isLocale(lang)) notFound();
  const [dict, place] = await Promise.all([getDictionary(lang), getPlace(id)]);
  if (!place) notFound();
  return <PlaceView lang={lang} dict={dict} place={place} />;
}

function PlaceView({
  lang,
  dict,
  place,
}: {
  lang: Locale;
  dict: Dictionary;
  place: NonNullable<Awaited<ReturnType<typeof getPlace>>>;
}) {
  return (
    <article>
      <h1 className="text-2xl font-bold">{place.name}</h1>
      {place.nameAr && (
        <p lang="ar" dir="rtl" className="mt-1 text-xl">
          {place.nameAr}
        </p>
      )}
      <p className="mt-2 text-lg">
        {dict.categories[place.category]}
        {place.address ? ` · ${place.address}` : ""}
      </p>
      <p className="mt-2">
        <Link
          href={`/${lang}/map?lat=${place.lat}&lng=${place.lng}`}
          className="tap-target underline"
        >
          {dict.place.showOnMap}
        </Link>
      </p>

      <section aria-labelledby="access-heading" className="mt-6">
        <h2 id="access-heading" className="text-xl font-semibold">
          {dict.place.accessibility}
        </h2>
        <p className="mt-2">{dict.place.noObservations}</p>
      </section>

      {place.source === "osm" && place.osmType && place.osmId && (
        <p className="mt-8 text-sm opacity-80">
          <a href={osmUrl(place.osmType, place.osmId)} rel="noopener" className="underline">
            {dict.place.source}
          </a>
        </p>
      )}
    </article>
  );
}

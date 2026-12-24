import { Flag } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { isLocale, type Locale } from "@/i18n/config";
import { formatDate, getDictionary, plural, type Dictionary } from "@/i18n/dictionaries";
import { ActionBar } from "@/components/action-bar";
import { SaveOfflineCopy } from "@/components/offline-copy";
import { PlaceObservations } from "@/components/place-observations";
import { BackButton, ShareButton } from "@/components/top-bar";
import { osmUrl } from "@/modules/places/osm";
import { observationsForPlace } from "@/server/observations/queries";
import { getPlace } from "@/server/places/queries";

export async function generateMetadata({
  params,
}: PageProps<"/[lang]/places/[id]">): Promise<Metadata> {
  const { lang, id } = await params;
  if (!isLocale(lang)) return {};
  const [dict, place] = await Promise.all([getDictionary(lang), getPlace(id)]);
  if (!place) return { title: dict.place.notFound };
  const observations = await observationsForPlace(place.id);
  const category = dict.categories[place.category];
  // Most recent visit first, so the first one carries the latest date.
  const status = observations.length
    ? plural(lang, dict.place.observationCount, observations.length, {
        date: formatDate(lang, observations[0].observedOn),
      })
    : dict.place.noObservations;
  const description = [category, place.address, status]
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
    <main id="main" className="mx-auto w-full max-w-xl flex-1">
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
      <SaveOfflineCopy
        lang={lang}
        placeId={place.id}
        name={place.name}
        labels={{ banner: dict.offline.banner, listLabel: dict.offline.listLabel }}
      />
      <div className="flex h-12 items-center justify-between px-2">
        <BackButton fallback={`/${lang}`} label={dict.nav.back} />
        <ShareButton title={place.name} label={dict.nav.share} copied={dict.nav.shareCopied} />
      </div>
      <header className="space-y-1.5 px-5 pt-1 pb-5">
        <p className="text-body-m font-semibold text-pine">{dict.categories[place.category]}</p>
        <h1 className="text-title-l font-semibold">{place.name}</h1>
        {place.nameAr && (
          <p lang="ar" dir="rtl" className="text-title-m">
            {place.nameAr}
          </p>
        )}
        {place.address && <p className="text-body-m text-muted">{place.address}</p>}
        {place.suggested && (
          <p className="inline-block rounded border-[1.5px] border-ink px-2 py-1 text-caption font-semibold">
            {dict.place.suggested}
          </p>
        )}
        <p>
          <Link href={`/${lang}/map?lat=${place.lat}&lng=${place.lng}`} className="tap-target link">
            {dict.place.showOnMap}
          </Link>
        </p>
      </header>

      <Suspense fallback={<p className="px-5">{dict.place.loading}</p>}>
        <PlaceObservations lang={lang} dict={dict} placeId={place.id} />
      </Suspense>

      <div className="band space-y-1 px-5 py-4">
        {place.source === "osm" && place.osmType && place.osmId && (
          <p className="text-caption text-muted">
            <a href={osmUrl(place.osmType, place.osmId)} rel="noopener" className="link-inline">
              {dict.place.source}
            </a>
          </p>
        )}
        <p>
          <Link href={`/${lang}/report?place=${place.id}`} prefetch={false} className="tap-target gap-2 text-body-m text-ink-soft">
            <Flag size={18} strokeWidth={2} aria-hidden="true" />
            <span className="link-inline">{dict.place.reportPlace}</span>
          </Link>
        </p>
      </div>

      <ActionBar>
        <Link href={`/${lang}/places/${place.id}/observe`} className="btn btn-mint w-full">
          {dict.place.addObservation}
        </Link>
      </ActionBar>
    </article>
  );
}

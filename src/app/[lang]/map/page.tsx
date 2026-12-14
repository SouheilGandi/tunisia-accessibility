import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { PlacesMap } from "@/components/places-map";
import { isLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionaries";

export async function generateMetadata({ params }: PageProps<"/[lang]/map">): Promise<Metadata> {
  const { lang } = await params;
  if (!isLocale(lang)) return {};
  const dict = await getDictionary(lang);
  return { title: dict.map.title };
}

export default async function MapPage({ params }: PageProps<"/[lang]/map">) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const dict = await getDictionary(lang);

  return (
    <main id="main" className="mx-auto w-full max-w-3xl flex-1 px-4 py-6">
      <h1 className="mb-4 text-2xl font-bold">{dict.map.title}</h1>
      <Suspense fallback={<p>{dict.map.loading}</p>}>
        <PlacesMap
          lang={lang}
          strings={{
            label: dict.map.label,
            listHeading: dict.map.listHeading,
            listEmpty: dict.map.listEmpty,
            listTruncated: dict.map.listTruncated,
            loading: dict.map.loading,
            showMap: dict.map.showMap,
            hideMap: dict.map.hideMap,
            noMap: dict.map.noMap,
            lightDataNote: dict.map.lightDataNote,
            selectedHeading: dict.map.selectedHeading,
            pointHeading: dict.map.pointHeading,
            pointIntro: dict.map.pointIntro,
            openPlace: dict.map.openPlace,
            addObservation: dict.place.addObservation,
            addObservationFor: dict.map.addObservationFor,
            addPlaceHere: dict.map.addPlaceHere,
            addPlace: dict.map.addPlace,
            close: dict.map.close,
            categories: dict.categories,
          }}
        />
      </Suspense>
    </main>
  );
}

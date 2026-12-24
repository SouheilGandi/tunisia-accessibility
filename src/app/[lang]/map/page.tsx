import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { accessLabels } from "@/components/access-strip";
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
    <main id="main" className="mx-auto w-full max-w-xl flex-1">
      <Suspense fallback={<p className="px-5 pt-4">{dict.map.loading}</p>}>
        <PlacesMap
          lang={lang}
          strings={{
            title: dict.map.title,
            label: dict.map.label,
            listHeading: dict.map.listHeading,
            listEmpty: dict.map.listEmpty,
            listTruncated: dict.map.listTruncated,
            loading: dict.map.loading,
            showMap: dict.map.showMap,
            hideMap: dict.map.hideMap,
            showList: dict.map.showList,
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
            filterLabel: dict.map.filterLabel,
            allPlaces: dict.map.allPlaces,
            withObservations: dict.map.withObservations,
            locate: dict.map.locate,
            locateFailed: dict.map.locateFailed,
            placeSummary: dict.map.placeSummary,
            placeNoObservations: dict.map.placeNoObservations,
            observationCount: dict.map.observationCount,
            noObservationYet: dict.map.noObservationYet,
            searchLabel: dict.feed.searchLabel,
            searchPlaceholder: dict.feed.searchPlaceholder,
            categories: dict.categories,
            access: accessLabels(dict),
            needs: dict.needs,
          }}
        />
      </Suspense>
    </main>
  );
}

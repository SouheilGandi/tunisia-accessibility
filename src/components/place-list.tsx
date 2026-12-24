import { ChevronRight } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries";
import type { Place } from "@/server/places/queries";

export function PlaceList({
  places,
  lang,
  dict,
  hrefFor = (place) => `/${lang}/places/${place.id}`,
  detailFor,
}: {
  places: Place[];
  lang: Locale;
  dict: Dictionary;
  /** Where each place leads; its page by default. */
  hrefFor?: (place: Place) => string;
  /** More lines about a place, under its category. */
  detailFor?: (place: Place) => ReactNode;
}) {
  return (
    <ul>
      {places.map((place) => (
        <li key={place.id} className="border-b border-line">
          <Link href={hrefFor(place)} className="flex min-h-12 items-center gap-3 py-3">
            <span className="min-w-0 flex-1">
              <span className="block text-title-s font-semibold">{place.name}</span>
              <span className="block text-body-m text-muted">
                {dict.categories[place.category]}
                {place.address ? ` · ${place.address}` : ""}
              </span>
              {detailFor?.(place)}
            </span>
            <ChevronRight size={20} strokeWidth={2} aria-hidden="true" className="shrink-0 text-muted rtl:rotate-180" />
          </Link>
        </li>
      ))}
    </ul>
  );
}

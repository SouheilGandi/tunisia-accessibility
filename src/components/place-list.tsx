import Link from "next/link";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries";
import type { Place } from "@/server/places/queries";

export function PlaceList({
  places,
  lang,
  dict,
}: {
  places: Place[];
  lang: Locale;
  dict: Dictionary;
}) {
  return (
    <ul className="divide-y divide-black/10 dark:divide-white/15">
      {places.map((place) => (
        <li key={place.id} className="py-3">
          <Link href={`/${lang}/places/${place.id}`} className="block min-h-11 underline-offset-4 hover:underline">
            <span className="block text-lg font-medium">{place.name}</span>
            <span className="block text-sm opacity-80">
              {dict.categories[place.category]}
              {place.address ? ` · ${place.address}` : ""}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

"use client";

import { ChevronRight, Navigation } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { findNearbyPlaces, type NearbyPlace } from "@/app/[lang]/observe/actions";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries";
import { format, plural } from "@/i18n/format";
import { nearbyMeters, roundPosition } from "@/modules/places/nearby";

type Status =
  | { kind: "idle" | "locating" | "denied" | "unavailable" | "failed" }
  | { kind: "results"; places: NearbyPlace[] };

/**
 * For someone at the door: the places around them, so they need not type a
 * name. Asks for the position only when the button is pressed.
 */
export function NearbyPlaces({
  lang,
  labels,
}: {
  lang: Locale;
  labels: Pick<Dictionary, "nearbyPlaces" | "categories">;
}) {
  const t = labels.nearbyPlaces;
  const [status, setStatus] = useState<Status>({ kind: "idle" });

  function find() {
    if (!("geolocation" in navigator)) return setStatus({ kind: "unavailable" });
    setStatus({ kind: "locating" });
    navigator.geolocation.getCurrentPosition(
      async ({ coords }) => {
        try {
          const places = await findNearbyPlaces(roundPosition({ lat: coords.latitude, lng: coords.longitude }));
          setStatus(places ? { kind: "results", places } : { kind: "failed" });
        } catch {
          setStatus({ kind: "failed" });
        }
      },
      (error) => setStatus({ kind: error.code === error.PERMISSION_DENIED ? "denied" : "unavailable" }),
      { enableHighAccuracy: true, timeout: 15_000, maximumAge: 30_000 },
    );
  }

  const busy = status.kind === "locating";
  let message = "";
  if (status.kind === "results") {
    message = status.places.length
      ? plural(lang, t.found, status.places.length, { meters: nearbyMeters })
      : format(t.none, { meters: nearbyMeters });
  } else if (status.kind !== "idle") message = t[status.kind];

  return (
    <div>
      <button
        type="button"
        onClick={find}
        disabled={busy}
        aria-describedby="nearby-privacy"
        className="btn btn-secondary w-full"
      >
        <Navigation size={20} strokeWidth={2} aria-hidden="true" />
        {t.button}
      </button>
      <p id="nearby-privacy" className="hint mt-2">
        {t.privacy}
      </p>
      <p role="status" className="text-body-m font-semibold not-empty:mt-3">
        {message}
      </p>
      {status.kind === "results" && (
        <>
          {status.places.length > 0 && (
            <ul aria-label={t.listLabel} className="mt-1">
              {status.places.map((place) => (
                <li key={place.id} className="border-b border-line">
                  <Link href={`/${lang}/places/${place.id}/observe`} className="flex min-h-12 items-center gap-3 py-3">
                    <span className="min-w-0 flex-1">
                      <span className="block text-title-s font-semibold">{place.name}</span>
                      <span className="block text-body-m text-muted">
                        {[labels.categories[place.category], place.address, format(t.distance, { meters: place.meters })]
                          .filter(Boolean)
                          .join(" · ")}
                      </span>
                    </span>
                    <ChevronRight
                      size={20}
                      strokeWidth={2}
                      aria-hidden="true"
                      className="shrink-0 text-muted rtl:rotate-180"
                    />
                  </Link>
                </li>
              ))}
            </ul>
          )}
          <p className="mt-2">
            <Link href={`/${lang}/places/new`} className="tap-target link">
              {t.missing}
            </Link>
          </p>
        </>
      )}
    </div>
  );
}

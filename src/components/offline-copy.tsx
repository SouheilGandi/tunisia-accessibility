"use client";

import { useEffect } from "react";
import type { Locale } from "@/i18n/config";
import { format, formatDate } from "@/i18n/format";
import { todayInTunis } from "@/modules/observations/dates";

// Off in development, where it would only show outdated pages.
const enabled = () => process.env.NODE_ENV === "production" && "serviceWorker" in navigator;

/** Starts the service worker (public/sw.js) that makes saved places readable offline. */
export function RegisterServiceWorker() {
  useEffect(() => {
    // Without it the site works as before, only not offline.
    if (enabled()) navigator.serviceWorker.register("/sw.js").catch(() => {});
  }, []);
  return null;
}

/** Asks the service worker to keep a copy of this place page on the device. */
export function SaveOfflineCopy({
  lang,
  placeId,
  name,
  labels,
}: {
  lang: Locale;
  placeId: string;
  name: string;
  /** `banner` has a {date} placeholder for the day the copy was made. */
  labels: { banner: string; listLabel: string };
}) {
  const { banner, listLabel } = labels;
  useEffect(() => {
    if (!enabled()) return;
    navigator.serviceWorker.ready
      .then(({ active }) =>
        active?.postMessage({
          type: "save-place",
          path: `/${lang}/places/${placeId}`,
          name,
          banner: format(banner, { date: formatDate(lang, todayInTunis()) }),
          listLabel,
        }),
      )
      .catch(() => {});
  }, [lang, placeId, name, banner, listLabel]);
  return null;
}

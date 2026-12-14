"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useTransition, type FormEvent, type ReactNode } from "react";
import { observationsNearMe, type NearMeResult } from "@/app/[lang]/feed-actions";
import type { Locale } from "@/i18n/config";
import { format, plural } from "@/i18n/format";
import {
  defaultNearMeRadiusKm,
  feedMaxShown,
  feedPageSize,
  nearMeRadiiKm,
  roundCoordinate,
} from "@/modules/feed/feed";
import { FeedList, type FeedLabels } from "./feed-item";

type Status =
  | { kind: "idle" }
  | { kind: "locating" }
  | { kind: "results"; result: NearMeResult }
  | { kind: "error"; reason: "denied" | "unavailable" | "failed" };

const buttonClass =
  "min-h-11 rounded bg-[#0b5394] px-5 text-lg font-medium text-white disabled:opacity-70";
const secondaryButtonClass = "tap-target underline";

/**
 * Wraps the server-rendered feed. "Near me" swaps it for observations of
 * places within the chosen distance, still newest first; it filters, it
 * does not rank. The position lives only in this component's memory and is
 * forgotten on "Show all observations". Needs JavaScript and geolocation,
 * so the form only appears once both are known to be there.
 */
export function NearMeFeed({
  lang,
  labels,
  children,
}: {
  lang: Locale;
  labels: FeedLabels;
  /** The full feed, shown unless near-me results replace it. */
  children: ReactNode;
}) {
  const text = labels.feed.nearMe;
  const [supported, setSupported] = useState(false);
  const [radiusKm, setRadiusKm] = useState<number>(defaultNearMeRadiusKm);
  const [status, setStatus] = useState<Status>({ kind: "idle" });
  const [pending, startTransition] = useTransition();
  const position = useRef<{ lat: number; lng: number } | null>(null);
  // Index of the first observation added by "Show more", to move focus to it.
  const focusIndex = useRef<number | null>(null);

  useEffect(() => {
    // Decided after hydration: the server cannot know what the browser offers.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setSupported("geolocation" in navigator);
  }, []);

  useEffect(() => {
    // After "Show more", move focus to the first new observation.
    if (status.kind !== "results" || focusIndex.current === null) return;
    const first = status.result.entries[focusIndex.current];
    focusIndex.current = null;
    if (first) document.getElementById(`feed-${first.id}`)?.focus();
  }, [status]);

  function load(radius: number, shown: number) {
    const at = position.current;
    if (!at) return;
    startTransition(async () => {
      try {
        const result = await observationsNearMe({ ...at, radiusKm: radius, shown });
        setStatus(result ? { kind: "results", result } : { kind: "error", reason: "failed" });
      } catch {
        setStatus({ kind: "error", reason: "failed" });
      }
    });
  }

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setStatus({ kind: "locating" });
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        position.current = { lat: roundCoordinate(coords.latitude), lng: roundCoordinate(coords.longitude) };
        load(radiusKm, feedPageSize);
      },
      (error) => {
        position.current = null;
        setStatus({ kind: "error", reason: error.code === error.PERMISSION_DENIED ? "denied" : "unavailable" });
      },
      { enableHighAccuracy: false, timeout: 15_000, maximumAge: 5 * 60_000 },
    );
  }

  function showMore(result: NearMeResult) {
    focusIndex.current = result.entries.length;
    load(result.radiusKm, result.entries.length + feedPageSize);
  }

  function showAll() {
    position.current = null;
    setStatus({ kind: "idle" });
  }

  const busy = status.kind === "locating" || pending;
  let message = "";
  if (status.kind === "locating") message = text.locating;
  else if (pending) message = text.loading;
  else if (status.kind === "error") message = text[status.reason];
  else if (status.kind === "results") {
    const { entries, hasMore, radiusKm: km } = status.result;
    if (entries.length === 0) message = format(text.none, { km });
    else if (hasMore) message = format(text.resultsMore, { count: entries.length, km });
    else message = plural(lang, text.results, entries.length, { km });
  }

  return (
    <>
      {supported && (
        <form onSubmit={onSubmit} aria-labelledby="near-me-heading" className="mt-4 rounded border border-black/20 p-4 dark:border-white/25">
          <h3 id="near-me-heading" className="text-lg font-semibold">
            {text.heading}
          </h3>
          <div className="mt-2 flex flex-wrap items-end gap-3">
            <div>
              <label htmlFor="near-me-radius" className="block font-medium">
                {text.radiusLabel}
              </label>
              <select
                id="near-me-radius"
                value={radiusKm}
                onChange={(event) => setRadiusKm(Number(event.target.value))}
                className="mt-1 min-h-11 rounded border border-black/40 px-3 text-lg dark:border-white/40 dark:bg-transparent"
              >
                {nearMeRadiiKm.map((km) => (
                  <option key={km} value={km}>
                    {format(text.radiusOption, { km })}
                  </option>
                ))}
              </select>
            </div>
            <button type="submit" disabled={busy} className={buttonClass}>
              {text.submit}
            </button>
          </div>
          <p className="mt-2 text-sm opacity-80">{text.privacy}</p>
        </form>
      )}

      <p role="status" className="font-medium not-empty:mt-3">
        {message}
      </p>
      {status.kind === "error" && (
        <p className="mt-1">
          <Link href={`/${lang}/map`} className="tap-target underline">
            {text.mapLink}
          </Link>
        </p>
      )}

      {status.kind === "results" ? (
        <NearMeResults
          lang={lang}
          labels={labels}
          result={status.result}
          busy={busy}
          onShowMore={showMore}
          onShowAll={showAll}
        />
      ) : (
        children
      )}
    </>
  );
}

function NearMeResults({
  lang,
  labels,
  result,
  busy,
  onShowMore,
  onShowAll,
}: {
  lang: Locale;
  labels: FeedLabels;
  result: NearMeResult;
  busy: boolean;
  onShowMore: (result: NearMeResult) => void;
  onShowAll: () => void;
}) {
  const text = labels.feed.nearMe;
  return (
    <>
      <p className="mt-1">
        <button type="button" onClick={onShowAll} className={secondaryButtonClass}>
          {text.showAll}
        </button>
      </p>
      {result.entries.length > 0 && <FeedList lang={lang} labels={labels} entries={result.entries} />}
      {result.hasMore && result.entries.length < feedMaxShown && (
        <p className="mt-4">
          <button type="button" disabled={busy} onClick={() => onShowMore(result)} className={secondaryButtonClass}>
            {text.showMore}
          </button>
        </p>
      )}
    </>
  );
}

"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useTransition, type ReactNode } from "react";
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

/**
 * Wraps the server-rendered feed. The "Near me" chip swaps it for
 * observations of places within the chosen distance, still newest first; it
 * filters, it does not rank. The position lives only in this component's
 * memory and is forgotten on "Recent". Needs JavaScript and geolocation, so
 * that chip only appears once both are known to be there.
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

  function nearMe() {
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

  function changeRadius(radius: number) {
    setRadiusKm(radius);
    if (position.current) load(radius, feedPageSize);
  }

  function showMore(result: NearMeResult) {
    focusIndex.current = result.entries.length;
    load(result.radiusKm, result.entries.length + feedPageSize);
  }

  function showAll() {
    position.current = null;
    setStatus({ kind: "idle" });
  }

  const nearMeOn = status.kind === "locating" || status.kind === "results" || pending;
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
      <div className="px-5 pb-4">
        {/* Rendered on the server too, so the feed does not move once the page loads. */}
        <div role="group" aria-label={labels.feed.filterLabel} className="flex min-h-11 flex-wrap gap-2">
          <button type="button" onClick={showAll} aria-pressed={!nearMeOn} className="chip">
            {labels.feed.recent}
          </button>
          {supported && (
            <button type="button" onClick={nearMe} disabled={busy} aria-pressed={nearMeOn} className="chip">
              {text.chip}
            </button>
          )}
        </div>
        {nearMeOn && (
          <>
            <div className="mt-3 flex items-center gap-3">
              <label htmlFor="near-me-radius" className="label">
                {text.radiusLabel}
              </label>
              <select
                id="near-me-radius"
                value={radiusKm}
                onChange={(event) => changeRadius(Number(event.target.value))}
                className="field min-h-11 w-auto pe-8"
              >
                {nearMeRadiiKm.map((km) => (
                  <option key={km} value={km}>
                    {format(text.radiusOption, { km })}
                  </option>
                ))}
              </select>
            </div>
            <p className="hint mt-2">{text.privacy}</p>
          </>
        )}
        <p role="status" className="text-body-m font-semibold not-empty:mt-3">
          {message}
        </p>
        {status.kind === "error" && (
          <p className="mt-1">
            <Link href={`/${lang}/map`} className="tap-target link">
              {text.mapLink}
            </Link>
          </p>
        )}
      </div>

      {status.kind === "results" ? (
        <NearMeResults
          lang={lang}
          labels={labels}
          result={status.result}
          busy={busy}
          onShowMore={showMore}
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
}: {
  lang: Locale;
  labels: FeedLabels;
  result: NearMeResult;
  busy: boolean;
  onShowMore: (result: NearMeResult) => void;
}) {
  const text = labels.feed.nearMe;
  return (
    <>
      {result.entries.length > 0 && <FeedList lang={lang} labels={labels} entries={result.entries} />}
      {result.hasMore && result.entries.length < feedMaxShown && (
        <p className="band px-5 py-5">
          <button type="button" disabled={busy} onClick={() => onShowMore(result)} className="btn btn-secondary w-full">
            {text.showMore}
          </button>
        </p>
      )}
    </>
  );
}

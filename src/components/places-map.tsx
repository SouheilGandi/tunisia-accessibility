"use client";

import { Check, List, Navigation, X } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import type {
  ExpressionSpecification,
  GeoJSONSource,
  Map as MapLibreMap,
  Marker,
  SymbolLayerSpecification,
} from "maplibre-gl";
import type { Locale } from "@/i18n/config";
import { format, formatDate, plural } from "@/i18n/format";
import { greaterTunisCenter } from "@/modules/places/area";
import type { Dictionary } from "@/i18n/dictionaries";
import { accessibilityFeatures, type AccessibilityFeature } from "@/modules/observations/features";
import type { NeedReport } from "@/modules/observations/needs";
import { AccessStrip, type AccessLabels, type AccessState } from "./access-strip";
import { loadMapLibre, mapStyleUrl } from "./maplibre";
import { NeedLines } from "./need-lines";
import { prefersLightData, supportsWebGL } from "./network";
import { SearchField } from "./search-field";

interface Feature {
  id: string;
  geometry: { coordinates: [number, number] };
  properties: { id: string; name: string; category: string; observations: number; needs?: NeedReport[] };
}

type Forms = { one: string; other: string };

export interface MapStrings {
  title: string;
  label: string;
  listHeading: string;
  listEmpty: string;
  listTruncated: string;
  loading: string;
  showMap: string;
  hideMap: string;
  /** "See the list ({count})" */
  showList: string;
  noMap: string;
  lightDataNote: string;
  selectedHeading: string;
  pointHeading: string;
  pointIntro: string;
  openPlace: string;
  addObservation: string;
  /** "Add an observation: {name}" */
  addObservationFor: string;
  addPlaceHere: string;
  addPlace: string;
  close: string;
  filterLabel: string;
  allPlaces: string;
  withObservations: string;
  locate: string;
  locateFailed: string;
  placeSummary: Forms;
  placeNoObservations: string;
  observationCount: Forms;
  noObservationYet: string;
  searchLabel: string;
  searchPlaceholder: string;
  categories: Record<string, string>;
  access: AccessLabels;
  needs: Dictionary["needs"];
}

interface PlaceSummary {
  observationCount: number;
  latestObservedOn: string | null;
  states: { feature: AccessibilityFeature; state: AccessState }[];
}

type Selection =
  | { kind: "place"; id: string; name: string; category: string; summary: PlaceSummary | null }
  | { kind: "point"; lng: number; lat: number };

type MapMode = "pending" | "shown" | "hidden" | "unsupported";

const storageKey = "map-visible";
const noneSelected: ExpressionSpecification = ["==", ["get", "id"], ""];
const observed: ExpressionSpecification = [">", ["get", "observations"], 0];
/** Observation counts drawn on the pins, in the style's Noto Sans. */
const countLayout: SymbolLayerSpecification["layout"] = {
  "text-field": ["to-string", ["get", "observations"]],
  "text-font": ["Noto Sans Bold"],
  "text-size": 13,
  "text-allow-overlap": true,
  "text-ignore-placement": true,
};

function coordinate(value: string | null, min: number, max: number): number | null {
  if (value === null) return null;
  const n = Number(value);
  return Number.isFinite(n) && n >= min && n <= max ? n : null;
}

/** The API address for an area and the chosen needs. */
function placesUrl(bbox: string, needs: AccessibilityFeature[]): string {
  return `/api/places?bbox=${bbox}${needs.map((need) => `&need=${need}`).join("")}`;
}

/** The area the list covers when the map is not shown. */
function bboxAround({ lng, lat }: { lng: number; lat: number }, close: boolean): string {
  const dLat = close ? 0.006 : 0.03;
  const dLng = close ? 0.008 : 0.04;
  return [lng - dLng, lat - dLat, lng + dLng, lat + dLat].join(",");
}

function readPreference(): boolean | null {
  try {
    const value = localStorage.getItem(storageKey);
    return value === null ? null : value === "1";
  } catch {
    return null;
  }
}

function savePreference(visible: boolean) {
  try {
    localStorage.setItem(storageKey, visible ? "1" : "0");
  } catch {
    // Private mode or blocked storage: the choice just is not remembered.
  }
}

/** The design's colours, read from CSS so pins follow light and dark mode. */
function pinColors() {
  const css = getComputedStyle(document.documentElement);
  const read = (name: string) => css.getPropertyValue(name).trim();
  return {
    paper: read("--paper"),
    ink: read("--ink"),
    mint: read("--mint"),
    onStatus: read("--on-status"),
    lineStrong: read("--line-strong"),
  };
}

export function PlacesMap({ lang, strings }: { lang: Locale; strings: MapStrings }) {
  const container = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const positionMarker = useRef<Marker | null>(null);
  const searchParams = useSearchParams();
  const [features, setFeatures] = useState<Feature[] | null>(null);
  const [truncated, setTruncated] = useState(false);
  const [mode, setMode] = useState<MapMode>("pending");
  const [selection, setSelection] = useState<Selection | null>(null);
  const [onlyObserved, setOnlyObserved] = useState(false);
  // Read when the map finishes loading, which may come after a tap on a chip.
  const onlyObservedRef = useRef(onlyObserved);
  const [locateFailed, setLocateFailed] = useState(false);
  const [needs, setNeeds] = useState<AccessibilityFeature[]>([]);
  // How many places in view nobody checked for these needs; null without needs.
  const [unknown, setUnknown] = useState<number | null>(null);
  // Read by the map's own events, which outlive a render.
  const needsRef = useRef(needs);
  const reloadRef = useRef<(() => void) | null>(null);

  const lat = coordinate(searchParams.get("lat"), -90, 90);
  const lng = coordinate(searchParams.get("lng"), -180, 180);
  const focus = lat !== null && lng !== null ? { lat, lng } : null;

  // Decide once whether to show the map: it costs about 2 MB on first load.
  useEffect(() => {
    let next: MapMode;
    if (!supportsWebGL()) next = "unsupported";
    else next = (readPreference() ?? !prefersLightData()) ? "shown" : "hidden";
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setMode(next);
  }, []);

  // Without a map, list the places around the focus point or the city centre.
  useEffect(() => {
    if (mode !== "hidden" && mode !== "unsupported") return;
    const controller = new AbortController();
    fetch(placesUrl(bboxAround(focus ?? greaterTunisCenter, Boolean(focus)), needs), {
      signal: controller.signal,
    })
      .then((response) => (response.ok ? response.json() : null))
      .then((data) => {
        if (!data) return;
        setFeatures(data.features);
        setTruncated(data.truncated);
        setUnknown(data.unknown ?? null);
      })
      .catch(() => {});
    return () => controller.abort();
  }, [mode, focus?.lat, focus?.lng, needs]); // eslint-disable-line react-hooks/exhaustive-deps

  // The sheet's access strip comes from the place's own summary.
  const selectedId = selection?.kind === "place" ? selection.id : null;
  useEffect(() => {
    if (!selectedId) return;
    const controller = new AbortController();
    fetch(`/api/places/${selectedId}/summary`, { signal: controller.signal })
      .then((response) => (response.ok ? response.json() : null))
      .then((summary: PlaceSummary | null) => {
        if (!summary) return;
        setSelection((current) =>
          current?.kind === "place" && current.id === selectedId ? { ...current, summary } : current,
        );
      })
      .catch(() => {});
    return () => controller.abort();
  }, [selectedId]);

  // A change of needs reloads the area on screen.
  useEffect(() => {
    needsRef.current = needs;
    reloadRef.current?.();
  }, [needs]);

  // "With observations" hides the empty pins; the list below follows.
  useEffect(() => {
    onlyObservedRef.current = onlyObserved;
    const map = mapRef.current;
    if (map?.getLayer("places-none")) {
      map.setLayoutProperty("places-none", "visibility", onlyObserved ? "none" : "visible");
    }
  }, [onlyObserved]);

  useEffect(() => {
    if (mode !== "shown" || !container.current) return;
    let map: MapLibreMap | undefined;
    let controller: AbortController | undefined;
    let cancelled = false;

    (async () => {
      const maplibre = await loadMapLibre();
      if (cancelled || !container.current) return;
      map = new maplibre.Map({
        container: container.current,
        style: mapStyleUrl(),
        center: focus ?? greaterTunisCenter,
        zoom: focus ? 16 : 12,
        // A small (i) button, so the credits never cover the locate button.
        attributionControl: { compact: true },
      });
      mapRef.current = map;
      if (focus) new maplibre.Marker({ color: pinColors().ink }).setLngLat(focus).addTo(map);

      // The list must work even if the tile service is down (ADR 0013), so
      // fetching does not wait for the style.
      let latest: unknown;
      const load = async () => {
        if (!map) return;
        controller?.abort();
        controller = new AbortController();
        const b = map.getBounds();
        const bbox = [b.getWest(), b.getSouth(), b.getEast(), b.getNorth()].join(",");
        try {
          const response = await fetch(placesUrl(bbox, needsRef.current), { signal: controller.signal });
          if (!response.ok) return;
          const data = await response.json();
          latest = data;
          (map.getSource("places") as GeoJSONSource | undefined)?.setData(data);
          setFeatures(data.features);
          setTruncated(data.truncated);
          setUnknown(data.unknown ?? null);
        } catch {
          // Aborted by a newer request, or offline: keep the last results.
        }
      };

      map.on("load", () => {
        if (!map) return;
        const color = pinColors();
        map.addSource("places", {
          type: "geojson",
          data: (latest as Parameters<GeoJSONSource["setData"]>[0] | undefined) ?? {
            type: "FeatureCollection",
            features: [],
          },
        });
        // Places nobody has described yet: small, pale pins.
        map.addLayer({
          id: "places-none",
          type: "circle",
          source: "places",
          filter: ["==", ["get", "observations"], 0],
          layout: { visibility: onlyObservedRef.current ? "none" : "visible" },
          paint: {
            // Hundreds of places across the city: dots when zoomed out.
            "circle-radius": ["interpolate", ["linear"], ["zoom"], 11, 3, 14, 6, 16, 11],
            "circle-color": color.paper,
            "circle-stroke-width": ["interpolate", ["linear"], ["zoom"], 11, 1, 14, 2],
            "circle-stroke-color": color.lineStrong,
          },
        });
        // Described places: ink pins with how many observations they have.
        map.addLayer({
          id: "places-observed",
          type: "circle",
          source: "places",
          filter: observed,
          paint: {
            "circle-radius": 16,
            "circle-color": color.ink,
            "circle-stroke-width": 2,
            "circle-stroke-color": color.paper,
          },
        });
        map.addLayer({
          id: "places-count",
          type: "symbol",
          source: "places",
          filter: observed,
          layout: countLayout,
          paint: { "text-color": color.paper },
        });
        map.addLayer({
          id: "places-selected",
          type: "circle",
          source: "places",
          filter: noneSelected,
          paint: {
            "circle-radius": 20,
            "circle-color": color.mint,
            "circle-stroke-width": 3,
            "circle-stroke-color": color.paper,
          },
        });
        map.addLayer({
          id: "places-selected-count",
          type: "symbol",
          source: "places",
          filter: ["all", noneSelected, observed],
          layout: countLayout,
          paint: { "text-color": color.onStatus },
        });
        for (const layer of ["places-none", "places-observed"]) {
          map.on("mouseenter", layer, () => map && (map.getCanvas().style.cursor = "pointer"));
          map.on("mouseleave", layer, () => map && (map.getCanvas().style.cursor = ""));
        }
      });

      // A tap on a place selects it; a tap elsewhere offers to add a place.
      map.on("click", (event) => {
        if (!map) return;
        const layers = ["places-selected", "places-observed", "places-none"].filter((id) => map?.getLayer(id));
        const hits = layers.length
          ? map.queryRenderedFeatures(
              [
                [event.point.x - 8, event.point.y - 8],
                [event.point.x + 8, event.point.y + 8],
              ],
              { layers },
            )
          : [];
        const hit = hits[0]?.properties as Feature["properties"] | undefined;
        const selected: ExpressionSpecification = hit ? ["==", ["get", "id"], hit.id] : noneSelected;
        if (map.getLayer("places-selected")) {
          map.setFilter("places-selected", selected);
          map.setFilter("places-selected-count", ["all", selected, observed]);
        }
        setSelection(
          hit
            ? { kind: "place", id: hit.id, name: hit.name, category: hit.category, summary: null }
            : { kind: "point", lng: event.lngLat.lng, lat: event.lngLat.lat },
        );
      });
      map.on("moveend", () => void load());
      reloadRef.current = () => void load();
      void load();
    })();

    return () => {
      cancelled = true;
      controller?.abort();
      mapRef.current = null;
      reloadRef.current = null;
      map?.remove();
    };
    // The map is created once per focus point.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, focus?.lat, focus?.lng]);

  /** Moves the map to the reader's position; it is never sent anywhere. */
  function locate() {
    setLocateFailed(false);
    navigator.geolocation.getCurrentPosition(
      async ({ coords }) => {
        const map = mapRef.current;
        if (!map) return;
        const at: [number, number] = [coords.longitude, coords.latitude];
        const maplibre = await loadMapLibre();
        positionMarker.current?.remove();
        positionMarker.current = new maplibre.Marker({ color: pinColors().mint }).setLngLat(at).addTo(map);
        map.easeTo({ center: at, zoom: 15 });
      },
      () => setLocateFailed(true),
      { enableHighAccuracy: true, timeout: 15_000, maximumAge: 60_000 },
    );
  }

  function toggleMap(visible: boolean) {
    savePreference(visible);
    setSelection(null);
    setMode(visible ? "shown" : "hidden");
  }

  const shown = features?.filter((f) => !onlyObserved || f.properties.observations > 0) ?? null;

  function showListBelow() {
    const heading = document.getElementById("map-list-heading");
    heading?.scrollIntoView({ block: "start" });
    heading?.focus({ preventScroll: true });
  }

  const noNeeds = needs.length === 0;

  function showPlaces(observedOnly: boolean) {
    setOnlyObserved(observedOnly);
    if (!noNeeds) setNeeds([]);
  }

  function toggleNeed(feature: AccessibilityFeature) {
    setSelection(null);
    setNeeds((current) => accessibilityFeatures.filter((f) => current.includes(f) !== (f === feature)));
  }

  const filters = (
    <>
      <div role="group" aria-label={strings.filterLabel} className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => showPlaces(false)}
          aria-pressed={noNeeds && !onlyObserved}
          className="chip"
        >
          {strings.allPlaces}
        </button>
        <button type="button" onClick={() => showPlaces(true)} aria-pressed={noNeeds && onlyObserved} className="chip">
          {strings.withObservations}
        </button>
      </div>
      {/* One row that scrolls sideways, so it never covers much of the map.
          "relative" keeps the hidden labels inside it, or they widen the page. */}
      <div
        role="group"
        aria-label={strings.needs.legend}
        className="relative -mx-5 flex gap-2 overflow-x-auto px-5 py-1 [scrollbar-width:none]"
      >
        {accessibilityFeatures.map((feature) => (
          <button
            key={feature}
            type="button"
            onClick={() => toggleNeed(feature)}
            aria-pressed={needs.includes(feature)}
            className="chip shrink-0 gap-1.5"
          >
            {needs.includes(feature) && <Check size={16} strokeWidth={3} aria-hidden="true" />}
            {strings.access.features[feature].short}
            <span className="sr-only">: {strings.access.features[feature].label}</span>
          </button>
        ))}
      </div>
      <p role="status" className="w-fit rounded bg-paper text-caption font-semibold not-empty:px-2.5 not-empty:py-1.5">
        {!noNeeds &&
          unknown !== null &&
          shown !== null &&
          [
            plural(lang, strings.needs.matches, shown.length),
            unknown > 0 && plural(lang, strings.needs.unknown, unknown),
          ]
            .filter(Boolean)
            .join(" ")}
      </p>
    </>
  );

  const search = (
    <SearchField
      action={`/${lang}/search`}
      id="map-search"
      label={strings.searchLabel}
      placeholder={strings.searchPlaceholder}
      outlined
    />
  );

  return (
    <>
      <h1 className={mode === "shown" || mode === "pending" ? "sr-only" : "px-5 pt-4 text-display font-bold"}>
        {strings.title}
      </h1>

      {mode === "shown" ? (
        <div className="relative">
          <div
            ref={container}
            role="region"
            aria-label={strings.label}
            className="h-[calc(100dvh-var(--spacing-bar))] min-h-96 w-full"
          />
          <div className="pointer-events-none absolute inset-x-0 top-0 z-10 space-y-2.5 px-5 pt-3 [&>*]:pointer-events-auto">
            {search}
            {filters}
          </div>
          {/* With large text the two buttons stack instead of overlapping. */}
          {!selection && (
            <div className="pointer-events-none absolute inset-x-5 bottom-12 z-10 flex flex-wrap-reverse items-end justify-between gap-2 [&>*]:pointer-events-auto">
              {/* Dragging pans the map, so on a phone the list below is out of reach without this. */}
              {shown !== null && (
                <button
                  type="button"
                  onClick={showListBelow}
                  className="flex min-h-12 items-center gap-2 rounded-full border-[1.5px] border-ink bg-paper px-4 font-semibold text-ink"
                >
                  <List size={20} strokeWidth={2} aria-hidden="true" />
                  {format(strings.showList, { count: String(shown.length) })}
                </button>
              )}
              {/* Only rendered in the browser (the map is never server-rendered). */}
              {"geolocation" in navigator && (
                <button
                  type="button"
                  onClick={locate}
                  aria-label={strings.locate}
                  className="ms-auto flex size-13 items-center justify-center rounded-full border-[1.5px] border-ink bg-paper text-ink"
                >
                  <Navigation size={22} strokeWidth={2} aria-hidden="true" />
                </button>
              )}
            </div>
          )}
          <p role="status" className="sr-only">
            {locateFailed ? strings.locateFailed : ""}
          </p>
          {/* Announced when a place or point is chosen on the map. */}
          <div aria-live="polite" className="absolute inset-x-0 bottom-0 z-10">
            {selection && <Sheet lang={lang} strings={strings} selection={selection} onClose={() => setSelection(null)} />}
          </div>
        </div>
      ) : (
        <div className="space-y-4 px-5 pt-4">
          {mode === "unsupported" && <p>{strings.noMap}</p>}
          {mode === "hidden" && (
            <div>
              <p className="hint">{strings.lightDataNote}</p>
              <button type="button" onClick={() => toggleMap(true)} className="btn btn-secondary mt-2">
                {strings.showMap}
              </button>
            </div>
          )}
          {mode !== "pending" && search}
          {mode !== "pending" && filters}
        </div>
      )}

      <section aria-labelledby="map-list-heading" className="px-5 pt-6">
        <div className="flex flex-wrap items-center justify-between gap-x-4">
          <h2 id="map-list-heading" tabIndex={-1} className="scroll-mt-4 text-title-m font-semibold">
            {strings.listHeading}
          </h2>
          {mode === "shown" && (
            <button type="button" onClick={() => toggleMap(false)} className="tap-target link">
              {strings.hideMap}
            </button>
          )}
        </div>
        <div aria-live="polite">
          {shown === null && <p className="mt-2">{strings.loading}</p>}
          {shown?.length === 0 && noNeeds && <p className="mt-2">{strings.listEmpty}</p>}
          {truncated && <p className="hint mt-2">{strings.listTruncated}</p>}
        </div>
        {shown && shown.length > 0 && (
          <ul className="mt-2">
            {shown.map((f) => (
              <li key={f.properties.id} className="border-b border-line py-3">
                <Link href={`/${lang}/places/${f.properties.id}`} className="block min-h-11">
                  <span className="block text-title-s font-semibold">{f.properties.name}</span>
                  <span className="block text-body-m text-muted">
                    {strings.categories[f.properties.category]}
                    {" · "}
                    {f.properties.observations > 0
                      ? plural(lang, strings.observationCount, f.properties.observations)
                      : strings.noObservationYet}
                  </span>
                  {f.properties.needs && (
                    <NeedLines
                      lang={lang}
                      labels={{ features: strings.access.features, needs: strings.needs }}
                      needs={f.properties.needs}
                    />
                  )}
                </Link>
                <Link
                  href={`/${lang}/places/${f.properties.id}/observe`}
                  aria-label={format(strings.addObservationFor, { name: f.properties.name })}
                  className="tap-target link text-body-m"
                >
                  {strings.addObservation}
                </Link>
              </li>
            ))}
          </ul>
        )}
        <p className="py-4">
          <Link href={`/${lang}/places/new`} className="tap-target link">
            {strings.addPlace}
          </Link>
        </p>
      </section>
    </>
  );
}

/** The bottom sheet for a chosen place or spot, with 24 px top corners. */
function Sheet({
  lang,
  strings,
  selection,
  onClose,
}: {
  lang: Locale;
  strings: MapStrings;
  selection: Selection;
  onClose: () => void;
}) {
  return (
    <section
      aria-labelledby="map-selection-heading"
      className="relative rounded-t-3xl bg-paper px-5 pt-7 pb-5 shadow-[0_-1px_0_var(--line)]"
    >
      <span aria-hidden="true" className="absolute top-2.5 left-1/2 h-1.25 w-10 -translate-x-1/2 rounded-full bg-line-strong" />
      <button
        type="button"
        onClick={onClose}
        aria-label={strings.close}
        className="absolute end-2 top-2 flex size-12 items-center justify-center rounded-full"
      >
        <X size={22} strokeWidth={2} aria-hidden="true" />
      </button>
      {selection.kind === "place" ? (
        <div className="space-y-3.5">
          <div className="pe-10">
            <h2 id="map-selection-heading" className="text-title-m font-semibold">
              <span className="sr-only">{strings.selectedHeading} </span>
              {selection.name}
            </h2>
            <p className="text-body-m text-muted">
              {selection.summary === null
                ? strings.categories[selection.category]
                : selection.summary.latestObservedOn
                  ? plural(lang, strings.placeSummary, selection.summary.observationCount, {
                      category: strings.categories[selection.category],
                      date: formatDate(lang, selection.summary.latestObservedOn),
                    })
                  : format(strings.placeNoObservations, { category: strings.categories[selection.category] })}
            </p>
          </div>
          {selection.summary && (
            <AccessStrip
              items={selection.summary.states}
              labels={strings.access}
              label={strings.access.access.summaryLabel}
            />
          )}
          <Link href={`/${lang}/places/${selection.id}`} className="btn btn-primary w-full">
            {strings.openPlace}
          </Link>
          <p className="text-center">
            <Link href={`/${lang}/places/${selection.id}/observe`} className="tap-target link">
              {strings.addObservation}
            </Link>
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          <h2 id="map-selection-heading" className="pe-10 text-title-m font-semibold">
            {strings.pointHeading}
          </h2>
          <p className="text-body-m">{strings.pointIntro}</p>
          <Link
            href={`/${lang}/places/new?lat=${selection.lat.toFixed(6)}&lng=${selection.lng.toFixed(6)}`}
            className="btn btn-primary w-full"
          >
            {strings.addPlaceHere}
          </Link>
        </div>
      )}
    </section>
  );
}

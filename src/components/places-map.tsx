"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import type { GeoJSONSource, Map as MapLibreMap } from "maplibre-gl";
import { greaterTunisCenter } from "@/modules/places/area";
import { loadMapLibre, mapStyleUrl } from "./maplibre";
import { prefersLightData, supportsWebGL } from "./network";

interface Feature {
  id: string;
  geometry: { coordinates: [number, number] };
  properties: { id: string; name: string; category: string };
}

interface Strings {
  label: string;
  listHeading: string;
  listEmpty: string;
  listTruncated: string;
  loading: string;
  showMap: string;
  hideMap: string;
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
  categories: Record<string, string>;
}

type Selection =
  | { kind: "place"; id: string; name: string; category: string }
  | { kind: "point"; lng: number; lat: number };

type MapMode = "pending" | "shown" | "hidden" | "unsupported";

const storageKey = "map-visible";

function coordinate(value: string | null, min: number, max: number): number | null {
  if (value === null) return null;
  const n = Number(value);
  return Number.isFinite(n) && n >= min && n <= max ? n : null;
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

export function PlacesMap({ lang, strings }: { lang: string; strings: Strings }) {
  const container = useRef<HTMLDivElement>(null);
  const searchParams = useSearchParams();
  const [features, setFeatures] = useState<Feature[] | null>(null);
  const [truncated, setTruncated] = useState(false);
  const [mode, setMode] = useState<MapMode>("pending");
  const [selection, setSelection] = useState<Selection | null>(null);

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
    fetch(`/api/places?bbox=${bboxAround(focus ?? greaterTunisCenter, Boolean(focus))}`, {
      signal: controller.signal,
    })
      .then((response) => (response.ok ? response.json() : null))
      .then((data) => {
        if (!data) return;
        setFeatures(data.features);
        setTruncated(data.truncated);
      })
      .catch(() => {});
    return () => controller.abort();
  }, [mode, focus?.lat, focus?.lng]); // eslint-disable-line react-hooks/exhaustive-deps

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
        style: mapStyleUrl,
        center: focus ?? greaterTunisCenter,
        zoom: focus ? 16 : 12,
      });
      map.addControl(new maplibre.NavigationControl(), "top-right");
      // Shows the position on the map only; it is never sent to the server.
      map.addControl(new maplibre.GeolocateControl({ trackUserLocation: false }), "top-right");
      if (focus) new maplibre.Marker().setLngLat(focus).addTo(map);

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
          const response = await fetch(`/api/places?bbox=${bbox}`, { signal: controller.signal });
          if (!response.ok) return;
          const data = await response.json();
          latest = data;
          (map.getSource("places") as GeoJSONSource | undefined)?.setData(data);
          setFeatures(data.features);
          setTruncated(data.truncated);
        } catch {
          // Aborted by a newer request, or offline: keep the last results.
        }
      };

      map.on("load", () => {
        if (!map) return;
        map.addSource("places", {
          type: "geojson",
          data: (latest as Parameters<GeoJSONSource["setData"]>[0] | undefined) ?? {
            type: "FeatureCollection",
            features: [],
          },
        });
        map.addLayer({
          id: "places",
          type: "circle",
          source: "places",
          paint: {
            // Big enough to tap with a thumb.
            "circle-radius": 9,
            "circle-color": "#0b5394",
            "circle-stroke-width": 2,
            "circle-stroke-color": "#ffffff",
          },
        });
        map.addLayer({
          id: "places-selected",
          type: "circle",
          source: "places",
          filter: ["==", ["get", "id"], ""],
          paint: {
            "circle-radius": 13,
            "circle-color": "#b3261e",
            "circle-stroke-width": 3,
            "circle-stroke-color": "#ffffff",
          },
        });
        map.on("mouseenter", "places", () => map && (map.getCanvas().style.cursor = "pointer"));
        map.on("mouseleave", "places", () => map && (map.getCanvas().style.cursor = ""));
      });

      // A tap on a place selects it; a tap elsewhere offers to add a place.
      map.on("click", (event) => {
        if (!map) return;
        const hits = map.getLayer("places")
          ? map.queryRenderedFeatures(
              [
                [event.point.x - 8, event.point.y - 8],
                [event.point.x + 8, event.point.y + 8],
              ],
              { layers: ["places"] },
            )
          : [];
        const hit = hits[0]?.properties as Feature["properties"] | undefined;
        if (hit) {
          map.setFilter("places-selected", ["==", ["get", "id"], hit.id]);
          setSelection({ kind: "place", id: hit.id, name: hit.name, category: hit.category });
        } else {
          if (map.getLayer("places-selected")) map.setFilter("places-selected", ["==", ["get", "id"], ""]);
          setSelection({ kind: "point", lng: event.lngLat.lng, lat: event.lngLat.lat });
        }
      });
      map.on("moveend", () => void load());
      void load();
    })();

    return () => {
      cancelled = true;
      controller?.abort();
      map?.remove();
    };
    // The map is created once per focus point.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, focus?.lat, focus?.lng]);

  function toggleMap(visible: boolean) {
    savePreference(visible);
    setSelection(null);
    setMode(visible ? "shown" : "hidden");
  }

  return (
    <>
      {mode === "unsupported" && <p className="mb-3">{strings.noMap}</p>}
      {mode === "hidden" && (
        <div className="mb-3">
          <p className="text-sm opacity-80">{strings.lightDataNote}</p>
          <button type="button" onClick={() => toggleMap(true)} className="tap-target font-medium underline">
            {strings.showMap}
          </button>
        </div>
      )}
      {mode === "shown" && (
        <>
          <div
            ref={container}
            role="region"
            aria-label={strings.label}
            className="h-[60vh] min-h-72 w-full rounded border border-black/10 dark:border-white/15"
          />
          <button type="button" onClick={() => toggleMap(false)} className="tap-target underline">
            {strings.hideMap}
          </button>
        </>
      )}

      {/* Announced when a place or point is chosen on the map. */}
      <div aria-live="polite">
        {selection && (
          <section
            aria-labelledby="map-selection-heading"
            className="mt-3 rounded border-2 border-[#0b5394] p-4 dark:border-[#8ab4f8]"
          >
            {selection.kind === "place" ? (
              <>
                <h2 id="map-selection-heading" className="text-lg font-semibold">
                  <span className="sr-only">{strings.selectedHeading} </span>
                  {selection.name}
                </h2>
                <p className="text-sm opacity-80">{strings.categories[selection.category]}</p>
                <div className="mt-2 flex flex-wrap gap-3">
                  <Link
                    href={`/${lang}/places/${selection.id}/observe`}
                    className="inline-flex min-h-11 items-center rounded bg-[#0b5394] px-4 font-medium text-white"
                  >
                    {strings.addObservation}
                  </Link>
                  <Link href={`/${lang}/places/${selection.id}`} className="tap-target underline">
                    {strings.openPlace}
                  </Link>
                </div>
              </>
            ) : (
              <>
                <h2 id="map-selection-heading" className="text-lg font-semibold">
                  {strings.pointHeading}
                </h2>
                <p className="mt-1">{strings.pointIntro}</p>
                <Link
                  href={`/${lang}/places/new?lat=${selection.lat.toFixed(6)}&lng=${selection.lng.toFixed(6)}`}
                  className="mt-2 inline-flex min-h-11 items-center rounded bg-[#0b5394] px-4 font-medium text-white"
                >
                  {strings.addPlaceHere}
                </Link>
              </>
            )}
            <button type="button" onClick={() => setSelection(null)} className="tap-target ms-3 underline">
              {strings.close}
            </button>
          </section>
        )}
      </div>

      <section aria-labelledby="map-list-heading" className="mt-6">
        <h2 id="map-list-heading" className="text-xl font-semibold">
          {strings.listHeading}
        </h2>
        <div aria-live="polite">
          {features === null && <p className="mt-2">{strings.loading}</p>}
          {features?.length === 0 && <p className="mt-2">{strings.listEmpty}</p>}
          {truncated && <p className="mt-2">{strings.listTruncated}</p>}
        </div>
        {features && features.length > 0 && (
          <ul className="divide-y divide-black/10 dark:divide-white/15">
            {features.map((f) => (
              <li key={f.properties.id} className="py-3">
                <Link href={`/${lang}/places/${f.properties.id}`} className="block min-h-11 hover:underline">
                  <span className="block text-lg font-medium">{f.properties.name}</span>
                  <span className="block text-sm opacity-80">
                    {strings.categories[f.properties.category]}
                  </span>
                </Link>
                <Link
                  href={`/${lang}/places/${f.properties.id}/observe`}
                  aria-label={strings.addObservationFor.replace("{name}", f.properties.name)}
                  className="tap-target text-sm underline"
                >
                  {strings.addObservation}
                </Link>
              </li>
            ))}
          </ul>
        )}
        <p className="mt-4">
          <Link href={`/${lang}/places/new`} className="tap-target font-medium underline">
            {strings.addPlace}
          </Link>
        </p>
      </section>
    </>
  );
}

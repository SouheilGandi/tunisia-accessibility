"use client";

import "maplibre-gl/dist/maplibre-gl.css";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import type { GeoJSONSource, Map as MapLibreMap } from "maplibre-gl";
import { greaterTunisCenter } from "@/modules/places/area";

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
  categories: Record<string, string>;
}

const styleUrl = "https://tiles.openfreemap.org/styles/liberty";

function coordinate(value: string | null, min: number, max: number): number | null {
  if (value === null) return null;
  const n = Number(value);
  return Number.isFinite(n) && n >= min && n <= max ? n : null;
}

export function PlacesMap({ lang, strings }: { lang: string; strings: Strings }) {
  const container = useRef<HTMLDivElement>(null);
  const searchParams = useSearchParams();
  const router = useRouter();
  const [features, setFeatures] = useState<Feature[] | null>(null);
  const [truncated, setTruncated] = useState(false);

  const lat = coordinate(searchParams.get("lat"), -90, 90);
  const lng = coordinate(searchParams.get("lng"), -180, 180);
  const focus = lat !== null && lng !== null ? { lat, lng } : null;

  useEffect(() => {
    if (!container.current) return;
    let map: MapLibreMap | undefined;
    let controller: AbortController | undefined;
    let cancelled = false;

    (async () => {
      const maplibre = await import("maplibre-gl");
      if (cancelled || !container.current) return;
      // Copied to public/ on install by scripts/copy-maplibre-worker.mjs.
      maplibre.setWorkerUrl(`/maplibre/maplibre-gl-worker-${maplibre.getVersion()}.mjs`);
      map = new maplibre.Map({
        container: container.current,
        style: styleUrl,
        center: focus ?? greaterTunisCenter,
        zoom: focus ? 16 : 12,
      });
      map.addControl(new maplibre.NavigationControl(), "top-right");
      map.addControl(
        new maplibre.GeolocateControl({ trackUserLocation: false }),
        "top-right",
      );
      if (focus) new maplibre.Marker().setLngLat(focus).addTo(map);

      // The list must work even if the tile service is down (ADR 0013 notes it
      // has no availability guarantee), so fetching does not wait for the style.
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
            "circle-radius": 7,
            "circle-color": "#0b5394",
            "circle-stroke-width": 2,
            "circle-stroke-color": "#ffffff",
          },
        });
        map.on("click", "places", (event) => {
          const id = event.features?.[0]?.properties?.id;
          if (id) router.push(`/${lang}/places/${id}`);
        });
        map.on("mouseenter", "places", () => map && (map.getCanvas().style.cursor = "pointer"));
        map.on("mouseleave", "places", () => map && (map.getCanvas().style.cursor = ""));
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
  }, [lang, router, focus?.lat, focus?.lng]);

  return (
    <>
      <div
        ref={container}
        role="region"
        aria-label={strings.label}
        className="h-[60vh] min-h-72 w-full rounded border border-black/10 dark:border-white/15"
      />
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
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}

"use client";

import { useEffect, useRef, useState } from "react";
import type { Map as MapLibreMap, Marker } from "maplibre-gl";
import { greaterTunisCenter } from "@/modules/places/area";
import { loadMapLibre, mapStyleUrl } from "./maplibre";
import { prefersLightData, supportsWebGL } from "./network";

export interface LocationStrings {
  legend: string;
  hint: string;
  useMyPosition: string;
  locating: string;
  locationFailed: string;
  showMap: string;
  mapLabel: string;
  noMap: string;
  chosen: string;
  none: string;
}

type Position = { lat: number; lng: number };

/**
 * Chooses where a new place is: the contributor's current position (read
 * once, only to fill this form), or a tap or drag on a small map. The map is
 * optional, so the form still works on phones without WebGL or on data saver.
 */
export function LocationPicker({
  initial,
  strings,
  errorId,
}: {
  initial: Position | null;
  strings: LocationStrings;
  errorId?: string;
}) {
  const [position, setPosition] = useState<Position | null>(initial);
  const [locating, setLocating] = useState<"idle" | "busy" | "failed">("idle");
  const [mapState, setMapState] = useState<"hidden" | "shown" | "unsupported">("hidden");
  const container = useRef<HTMLDivElement>(null);
  const map = useRef<MapLibreMap | null>(null);
  const marker = useRef<Marker | null>(null);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (!supportsWebGL()) setMapState("unsupported");
    else if (!prefersLightData()) setMapState("shown");
  }, []);

  useEffect(() => {
    if (mapState !== "shown" || !container.current) return;
    let cancelled = false;
    (async () => {
      const maplibre = await loadMapLibre();
      if (cancelled || !container.current) return;
      const start = position ?? greaterTunisCenter;
      const instance = new maplibre.Map({
        container: container.current,
        style: mapStyleUrl(),
        center: start,
        zoom: position ? 17 : 12,
      });
      instance.addControl(new maplibre.NavigationControl({ showCompass: false }), "top-right");
      // The design's ink, read from CSS so the pin follows light and dark mode.
      const ink = getComputedStyle(document.documentElement).getPropertyValue("--ink").trim();
      const pin = new maplibre.Marker({ draggable: true, color: ink || undefined });
      if (position) pin.setLngLat(position).addTo(instance);
      pin.on("dragend", () => {
        const { lng, lat } = pin.getLngLat();
        setPosition({ lng, lat });
      });
      instance.on("click", (event) => {
        pin.setLngLat(event.lngLat).addTo(instance);
        setPosition({ lng: event.lngLat.lng, lat: event.lngLat.lat });
      });
      map.current = instance;
      marker.current = pin;
    })();
    return () => {
      cancelled = true;
      map.current?.remove();
      map.current = null;
    };
    // The map is created once; later moves go through the marker.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mapState]);

  function locateMe() {
    if (!navigator.geolocation) return setLocating("failed");
    setLocating("busy");
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        const next = { lat: coords.latitude, lng: coords.longitude };
        setPosition(next);
        setLocating("idle");
        if (map.current && marker.current) {
          marker.current.setLngLat(next).addTo(map.current);
          map.current.jumpTo({ center: next, zoom: 17 });
        }
      },
      () => setLocating("failed"),
      { enableHighAccuracy: true, timeout: 15_000, maximumAge: 60_000 },
    );
  }

  return (
    <fieldset
      aria-describedby={errorId ? `location-hint ${errorId}` : "location-hint"}
      className="rounded-md border-[1.5px] border-line p-3"
    >
      <legend className="px-1 font-semibold">{strings.legend}</legend>
      <p id="location-hint" className="hint">
        {strings.hint}
      </p>
      <input type="hidden" name="lat" value={position ? position.lat.toFixed(6) : ""} />
      <input type="hidden" name="lng" value={position ? position.lng.toFixed(6) : ""} />
      <div className="mt-2 flex flex-wrap gap-x-4">
        <button
          type="button"
          onClick={locateMe}
          disabled={locating === "busy"}
          className="tap-target link"
        >
          {locating === "busy" ? strings.locating : strings.useMyPosition}
        </button>
        {mapState === "hidden" && (
          <button type="button" onClick={() => setMapState("shown")} className="tap-target link">
            {strings.showMap}
          </button>
        )}
      </div>
      {mapState === "unsupported" && <p className="mt-1 text-body-m">{strings.noMap}</p>}
      {mapState === "shown" && (
        <div
          ref={container}
          role="region"
          aria-label={strings.mapLabel}
          className="mt-2 h-72 w-full rounded-md border border-line"
        />
      )}
      <p role="status" className="mt-2">
        {locating === "failed"
          ? strings.locationFailed
          : position
            ? strings.chosen.replace("{lat}", position.lat.toFixed(5)).replace("{lng}", position.lng.toFixed(5))
            : strings.none}
      </p>
    </fieldset>
  );
}

"use client";

import { Check } from "lucide-react";
import { useEffect, useRef } from "react";
import type { Dictionary } from "@/i18n/dictionaries";
import { accessibilityFeatures } from "@/modules/observations/features";
import { parseNeeds } from "@/modules/observations/needs";

/**
 * The needs to filter by, inside the search form. Like the search box, it is
 * part of the static page and picks up the current ?need= once interactive.
 */
export function NeedCheckboxes({ legend, features }: { legend: string; features: Dictionary["features"] }) {
  const ref = useRef<HTMLFieldSetElement>(null);
  useEffect(() => {
    const boxes = [...(ref.current?.querySelectorAll<HTMLInputElement>("input") ?? [])];
    if (boxes.some((box) => box.checked)) return;
    const needs: string[] = parseNeeds(new URLSearchParams(window.location.search).getAll("need"));
    for (const box of boxes) box.checked = needs.includes(box.value);
  }, []);
  return (
    <fieldset ref={ref}>
      <legend className="label">{legend}</legend>
      <div className="mt-2 flex flex-wrap gap-2">
        {accessibilityFeatures.map((feature) => (
          <label
            key={feature}
            className="chip relative cursor-pointer gap-1.5 has-[:checked]:border-ink has-[:checked]:bg-ink has-[:checked]:text-paper has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-ink"
          >
            <input
              type="checkbox"
              name="need"
              value={feature}
              className="peer absolute inset-0 m-0 size-full cursor-pointer appearance-none opacity-0"
            />
            <Check size={16} strokeWidth={3} aria-hidden="true" className="hidden peer-checked:block" />
            {features[feature].label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

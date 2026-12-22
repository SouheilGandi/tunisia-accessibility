"use server";

import { updateTag } from "next/cache";
import { redirect, RedirectType } from "next/navigation";
import type { Locale } from "@/i18n/config";
import type { PlaceCategory } from "@/modules/places/categories";
import { validatePlaceSuggestion, type PlaceSuggestionError } from "@/modules/places/suggestion";
import { db } from "@/server/db/client";
import * as repo from "@/server/places/repository";
import { readViewer } from "@/server/session";

export interface PlaceSuggestionState {
  errors: (PlaceSuggestionError | "tooMany")[];
  /** Existing places close by, shown before creating a likely duplicate. */
  nearby?: { id: string; name: string; category: PlaceCategory }[];
}

/** Generous for a pilot, but stops a runaway script before moderation. */
const dailyLimit = 20;

const text = (value: FormDataEntryValue | null) => (typeof value === "string" ? value : "");

export async function suggestPlace(
  lang: Locale,
  _prev: PlaceSuggestionState,
  form: FormData,
): Promise<PlaceSuggestionState> {
  const here = `/${lang}/places/new`;
  const viewer = await readViewer();
  if (!viewer) redirect(`/${lang}/sign-in?next=${encodeURIComponent(here)}`);
  if (!viewer.displayName) redirect(`/${lang}/pseudonym?next=${encodeURIComponent(here)}`);

  const result = validatePlaceSuggestion({
    name: text(form.get("name")),
    category: text(form.get("category")),
    address: text(form.get("address")),
    lat: text(form.get("lat")),
    lng: text(form.get("lng")),
  });
  if (!result.ok) return { errors: result.errors };

  if ((await repo.recentSuggestionCount(db(), viewer.id)) >= dailyLimit) {
    return { errors: ["tooMany"] };
  }

  if (form.get("notListed") !== "on") {
    const nearby = await repo.nearbyPlaces(db(), result.value);
    if (nearby.length > 0) {
      return {
        errors: [],
        nearby: nearby.map(({ id, name, category }) => ({ id, name, category })),
      };
    }
  }

  const id = await repo.insertSuggestedPlace(db(), result.value, viewer.id);
  updateTag("places");
  // Most people add a place in order to describe its access.
  redirect(`/${lang}/places/${id}/observe`, RedirectType.replace);
}

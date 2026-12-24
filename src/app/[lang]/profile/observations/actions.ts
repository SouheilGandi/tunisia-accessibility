"use server";

import { updateTag } from "next/cache";
import { redirect, RedirectType } from "next/navigation";
import type { ObservationFormState } from "@/app/[lang]/places/[id]/actions";
import type { Locale } from "@/i18n/config";
import { earliestCorrectedOn } from "@/modules/observations/correction";
import { todayInTunis } from "@/modules/observations/dates";
import { validateObservation } from "@/modules/observations/observation";
import { isUuid } from "@/modules/uuid";
import { db } from "@/server/db/client";
import { readObservationDraft, readPhoto } from "@/server/observations/form";
import { observationTags } from "@/server/observations/queries";
import * as repo from "@/server/observations/repository";
import { readViewer } from "@/server/session";

const listPath = (lang: Locale) => `/${lang}/profile/observations`;

function observationsChanged(placeId: string) {
  updateTag(observationTags.place(placeId));
  updateTag(observationTags.all);
}

/** Corrects one of the viewer's own observations (ADR 0027). */
export async function correctObservation(
  lang: Locale,
  id: string,
  _prev: ObservationFormState,
  form: FormData,
): Promise<ObservationFormState> {
  const viewer = await readViewer();
  if (!viewer) redirect(`/${lang}/sign-in?next=${encodeURIComponent(`${listPath(lang)}/${id}`)}`);

  const [current] = isUuid(id) ? await repo.ownObservations(db(), viewer.id, id) : [];
  if (!current) return { errors: ["notFound"] };

  const today = todayInTunis();
  const result = validateObservation(
    readObservationDraft(form),
    today,
    earliestCorrectedOn(today, current.observedOn),
  );
  if (!result.ok) return { errors: result.errors };
  const photo = await readPhoto(form);
  if (photo === "invalid") return { errors: ["photoInvalid"] };

  const saved = await repo.correctObservation(db(), {
    id,
    authorId: viewer.id,
    ...result.value,
    photo: photo ? { replaceWith: photo } : form.get("removePhoto") === "on" ? "remove" : "keep",
  });
  if ("block" in saved) return { errors: [saved.block === "confirmed" ? "confirmed" : "notFound"] };

  observationsChanged(saved.placeId);
  redirect(`/${lang}/places/${saved.placeId}#observation-${id}`, RedirectType.replace);
}

/** Deletes one of the viewer's own observations for good. */
export async function deleteObservation(lang: Locale, id: string) {
  const viewer = await readViewer();
  if (!viewer) redirect(`/${lang}/sign-in?next=${encodeURIComponent(listPath(lang))}`);
  const placeId = isUuid(id) ? await repo.deleteObservation(db(), id, viewer.id) : null;
  if (!placeId) redirect(listPath(lang), RedirectType.replace);
  observationsChanged(placeId);
  redirect(`${listPath(lang)}?deleted=${id}`, RedirectType.replace);
}

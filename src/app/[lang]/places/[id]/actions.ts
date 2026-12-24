"use server";

import { updateTag } from "next/cache";
import { redirect, RedirectType } from "next/navigation";
import type { Locale } from "@/i18n/config";
import { validateConfirmation, type ConfirmationError } from "@/modules/observations/confirmation";
import { todayInTunis } from "@/modules/observations/dates";
import { validateObservation, type ObservationError } from "@/modules/observations/observation";
import { db } from "@/server/db/client";
import * as repo from "@/server/observations/repository";
import { formText as text, readObservationDraft, readPhoto } from "@/server/observations/form";
import { observationTags } from "@/server/observations/queries";
import { savePhoto } from "@/server/photos";
import { getPlace } from "@/server/places/queries";
import { readViewer } from "@/server/session";

export interface ObservationFormState {
  /** "confirmed" and "notFound" only come from corrections (ADR 0027). */
  errors: (ObservationError | "photoInvalid" | "tooMany" | "confirmed" | "notFound")[];
}

/** A generous ceiling that still stops a runaway script before moderation. */
const dailyLimit = 30;

export async function createObservation(
  lang: Locale,
  placeId: string,
  _prev: ObservationFormState,
  form: FormData,
): Promise<ObservationFormState> {
  const observePath = `/${lang}/places/${placeId}/observe`;
  const viewer = await readViewer();
  if (!viewer) redirect(`/${lang}/sign-in?next=${encodeURIComponent(observePath)}`);
  if (!viewer.displayName) redirect(`/${lang}/pseudonym?next=${encodeURIComponent(observePath)}`);
  const place = await getPlace(placeId);
  if (!place) redirect(`/${lang}`);

  const result = validateObservation(readObservationDraft(form), todayInTunis());
  if (!result.ok) return { errors: result.errors };

  if ((await repo.recentObservationCount(db(), viewer.id)) >= dailyLimit) {
    return { errors: ["tooMany"] };
  }

  const photo = await readPhoto(form);
  if (photo === "invalid") return { errors: ["photoInvalid"] };
  const photoId = photo ? await savePhoto(db(), photo, viewer.id) : null;

  const id = await repo.insertObservation(db(), {
    placeId,
    authorId: viewer.id,
    ...result.value,
    photoId,
    photoAlt: photoId ? result.value.photoAlt : null,
  });
  updateTag(observationTags.place(placeId));
  updateTag(observationTags.all);
  redirect(`/${lang}/places/${placeId}#observation-${id}`, RedirectType.replace);
}

export interface ConfirmState {
  done?: boolean;
  error?: ConfirmationError | "notFound";
}

export async function confirmObservation(
  lang: Locale,
  placeId: string,
  observationId: string,
  _prev: ConfirmState,
  form: FormData,
): Promise<ConfirmState> {
  const viewer = await readViewer();
  if (!viewer) redirect(`/${lang}/sign-in?next=${encodeURIComponent(`/${lang}/places/${placeId}`)}`);

  const observation = await repo.getObservationForConfirmation(db(), observationId, viewer.id);
  if (!observation || observation.placeId !== placeId) return { error: "notFound" };

  const result = validateConfirmation(
    {
      // A deleted author can no longer be the one confirming.
      observationAuthorId: observation.authorId ?? "",
      observedOn: observation.observedOn,
      userId: viewer.id,
      alreadyConfirmed: observation.alreadyConfirmed,
    },
    text(form.get("confirmedOn")),
    todayInTunis(),
  );
  if (!result.ok) return { error: result.errors[0] };

  const inserted = await repo.insertConfirmation(db(), {
    observationId,
    userId: viewer.id,
    confirmedOn: result.value,
  });
  if (!inserted) return { error: "alreadyConfirmed" };
  updateTag(observationTags.place(placeId));
  updateTag(observationTags.all);
  return { done: true };
}

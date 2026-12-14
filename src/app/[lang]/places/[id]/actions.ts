"use server";

import { updateTag } from "next/cache";
import { redirect } from "next/navigation";
import type { Locale } from "@/i18n/config";
import { validateConfirmation, type ConfirmationError } from "@/modules/observations/confirmation";
import { todayInTunis } from "@/modules/observations/dates";
import { accessibilityFeatures } from "@/modules/observations/features";
import { validateObservation, type ObservationError } from "@/modules/observations/observation";
import { photoMaxBytes, stripJpegMetadata } from "@/modules/observations/photo";
import { db } from "@/server/db/client";
import * as repo from "@/server/observations/repository";
import { observationTags } from "@/server/observations/queries";
import { photosEnabled, uploadPhoto } from "@/server/photos";
import { getPlace } from "@/server/places/queries";
import { readViewer } from "@/server/session";

export interface ObservationFormState {
  errors: (ObservationError | "photoInvalid" | "photoUploadFailed" | "tooMany")[];
}

/** A generous ceiling that still stops a runaway script before moderation. */
const dailyLimit = 30;

const text = (value: FormDataEntryValue | null) => (typeof value === "string" ? value : "");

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

  const result = validateObservation(
    {
      answers: Object.fromEntries(accessibilityFeatures.map((f) => [f, text(form.get(`answer.${f}`))])),
      observedOn: text(form.get("observedOn")),
      note: text(form.get("note")),
      firstHand: form.get("firstHand") === "on",
      photoAlt: text(form.get("photoAlt")),
    },
    todayInTunis(),
  );
  if (!result.ok) return { errors: result.errors };

  if ((await repo.recentObservationCount(db(), viewer.id)) >= dailyLimit) {
    return { errors: ["tooMany"] };
  }

  let photoPath: string | null = null;
  const photo = form.get("photo");
  if (photosEnabled() && photo instanceof File && photo.size > 0) {
    const stripped =
      photo.size <= photoMaxBytes ? stripJpegMetadata(new Uint8Array(await photo.arrayBuffer())) : null;
    if (!stripped) return { errors: ["photoInvalid"] };
    try {
      photoPath = await uploadPhoto(stripped);
    } catch (error) {
      console.error(error);
      return { errors: ["photoUploadFailed"] };
    }
  }

  const id = await repo.insertObservation(db(), {
    placeId,
    authorId: viewer.id,
    ...result.value,
    photoPath,
    photoAlt: photoPath ? result.value.photoAlt : null,
  });
  updateTag(observationTags.place(placeId));
  updateTag(observationTags.all);
  redirect(`/${lang}/places/${placeId}#observation-${id}`);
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

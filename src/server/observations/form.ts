import { accessibilityFeatures } from "@/modules/observations/features";
import type { ObservationDraft } from "@/modules/observations/observation";
import { photoMaxBytes, stripJpegMetadata } from "@/modules/observations/photo";

export const formText = (value: FormDataEntryValue | null) => (typeof value === "string" ? value : "");

/** The checklist form's fields, for a new observation or a correction. */
export function readObservationDraft(form: FormData): ObservationDraft {
  return {
    answers: Object.fromEntries(accessibilityFeatures.map((f) => [f, formText(form.get(`answer.${f}`))])),
    entrance: { steps: formText(form.get("entrance.steps")), ramp: formText(form.get("entrance.ramp")) },
    observedOn: formText(form.get("observedOn")),
    note: formText(form.get("note")),
    firstHand: form.get("firstHand") === "on",
    photoAlt: formText(form.get("photoAlt")),
  };
}

/** The submitted photo without its EXIF and GPS data, or null if there is none. */
export async function readPhoto(form: FormData): Promise<Uint8Array | null | "invalid"> {
  const photo = form.get("photo");
  if (!(photo instanceof File) || photo.size === 0) return null;
  if (photo.size > photoMaxBytes) return "invalid";
  return stripJpegMetadata(new Uint8Array(await photo.arrayBuffer())) ?? "invalid";
}

"use client";

import { startTransition, useActionState, useEffect, useRef, useState, type FormEvent } from "react";
import type { ObservationFormState } from "@/app/[lang]/places/[id]/actions";
import type { Dictionary } from "@/i18n/dictionaries";
import { format } from "@/i18n/format";
import { accessibilityFeatures, featureAnswers } from "@/modules/observations/features";
import { maxNoteLength, maxPhotoAltLength } from "@/modules/observations/observation";
import { compressPhoto } from "./compress-photo";

type Action = (state: ObservationFormState, form: FormData) => Promise<ObservationFormState>;

const inputClass =
  "min-h-11 w-full rounded border border-black/40 px-3 text-lg dark:border-white/40 dark:bg-transparent";

export function ObservationForm({
  action,
  dict,
  today,
  earliest,
  displayName,
  photosEnabled,
}: {
  action: Action;
  dict: Pick<Dictionary, "observe" | "features" | "answers">;
  today: string;
  earliest: string;
  displayName: string;
  photosEnabled: boolean;
}) {
  const [state, formAction, pending] = useActionState(action, { errors: [] });
  const summaryRef = useRef<HTMLDivElement>(null);
  const photo = useRef<Blob | null>(null);
  const [photoStatus, setPhotoStatus] = useState<"none" | "preparing" | "ready" | "failed">("none");
  const [photoSize, setPhotoSize] = useState(0);
  const t = dict.observe;

  // Move focus to the error summary so screen reader users hear it.
  useEffect(() => {
    if (state.errors.length > 0) summaryRef.current?.focus();
  }, [state]);

  async function onPhotoChange(file: File | undefined) {
    photo.current = null;
    if (!file) return setPhotoStatus("none");
    setPhotoStatus("preparing");
    try {
      photo.current = await compressPhoto(file);
      setPhotoSize(Math.round(photo.current.size / 1024));
      setPhotoStatus("ready");
    } catch {
      setPhotoStatus("failed");
    }
  }

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    // Submitting by hand keeps the fields filled in if the server finds an
    // error, and sends the compressed photo instead of the original.
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    form.delete("photo");
    if (photo.current) form.set("photo", photo.current, "photo.jpg");
    startTransition(() => formAction(form));
  }

  const busy = pending || photoStatus === "preparing";

  return (
    <form action={formAction} onSubmit={onSubmit} className="mt-6 space-y-6" noValidate>
      {state.errors.length > 0 && (
        <div
          ref={summaryRef}
          tabIndex={-1}
          role="alert"
          className="rounded border-2 border-[#b3261e] p-4 dark:border-[#f2b8b5]"
        >
          <h2 className="text-lg font-semibold">{t.errorsHeading}</h2>
          <ul className="mt-2 list-disc ps-6">
            {state.errors.map((error) => (
              <li key={error}>{t.errors[error]}</li>
            ))}
          </ul>
        </div>
      )}

      <div>
        <label htmlFor="observedOn" className="block font-medium">
          {t.dateLabel}
        </label>
        <p id="observedOn-hint" className="text-sm opacity-80">
          {t.dateHint}
        </p>
        <input
          id="observedOn"
          name="observedOn"
          type="date"
          defaultValue={today}
          min={earliest}
          max={today}
          required
          aria-describedby="observedOn-hint"
          className={`${inputClass} mt-1 max-w-60`}
        />
      </div>

      <section aria-labelledby="checklist-heading">
        <h2 id="checklist-heading" className="text-xl font-semibold">
          {t.checklistHeading}
        </h2>
        <div className="mt-3 space-y-4">
          {accessibilityFeatures.map((feature) => (
            <fieldset
              key={feature}
              aria-describedby={`${feature}-hint`}
              className="rounded border border-black/20 p-3 dark:border-white/25"
            >
              <legend className="px-1 font-semibold">{dict.features[feature].label}</legend>
              <p id={`${feature}-hint`} className="text-sm opacity-80">
                {dict.features[feature].hint}
              </p>
              <div className="mt-1 flex flex-wrap gap-x-5">
                {featureAnswers.map((answer) => (
                  <label key={answer} className="tap-target gap-2">
                    <input
                      type="radio"
                      name={`answer.${feature}`}
                      value={answer}
                      defaultChecked={answer === "notChecked"}
                      className="size-5"
                    />
                    {dict.answers[answer]}
                  </label>
                ))}
              </div>
            </fieldset>
          ))}
        </div>
      </section>

      <div>
        <label htmlFor="note" className="block font-medium">
          {t.noteLabel}
        </label>
        <p id="note-hint" className="text-sm opacity-80">
          {format(t.noteHint, { max: maxNoteLength })}
        </p>
        <textarea
          id="note"
          name="note"
          rows={4}
          maxLength={maxNoteLength}
          aria-describedby="note-hint"
          className={`${inputClass} mt-1 py-2`}
        />
      </div>

      {photosEnabled && (
        <div className="space-y-4">
          <div>
            <label htmlFor="photo" className="block font-medium">
              {t.photoLabel}
            </label>
            <p id="photo-hint" className="text-sm opacity-80">
              {t.photoHint}
            </p>
            <input
              id="photo"
              name="photo"
              type="file"
              accept="image/*"
              aria-describedby="photo-hint photo-status"
              onChange={(e) => onPhotoChange(e.currentTarget.files?.[0])}
              className="mt-1 min-h-11 w-full text-lg"
            />
            <p id="photo-status" role="status" className="text-sm">
              {photoStatus === "preparing" && t.photoPreparing}
              {photoStatus === "ready" && format(t.photoReady, { size: photoSize })}
              {photoStatus === "failed" && t.errors.photoInvalid}
            </p>
          </div>
          <div>
            <label htmlFor="photoAlt" className="block font-medium">
              {t.photoAltLabel}
            </label>
            <p id="photoAlt-hint" className="text-sm opacity-80">
              {t.photoAltHint}
            </p>
            <input
              id="photoAlt"
              name="photoAlt"
              type="text"
              maxLength={maxPhotoAltLength}
              aria-describedby="photoAlt-hint"
              className={`${inputClass} mt-1`}
            />
          </div>
        </div>
      )}

      <label className="tap-target items-start gap-3">
        <input type="checkbox" name="firstHand" required className="mt-1 size-5 shrink-0" />
        <span>{t.firstHand}</span>
      </label>

      <p>{format(t.publicNotice, { name: displayName })}</p>

      <button
        type="submit"
        disabled={busy}
        aria-disabled={busy}
        className="min-h-11 rounded bg-[#0b5394] px-5 text-lg font-medium text-white disabled:opacity-70"
      >
        {pending ? t.submitting : t.submit}
      </button>
    </form>
  );
}

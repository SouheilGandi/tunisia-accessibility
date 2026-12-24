"use client";

import { Calendar, Camera } from "lucide-react";
import Link from "next/link";
import { startTransition, useActionState, useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import type { ObservationFormState } from "@/app/[lang]/places/[id]/actions";
import type { Dictionary } from "@/i18n/dictionaries";
import { format } from "@/i18n/format";
import {
  asksEntranceDetails,
  entranceRamps,
  entranceStepCounts,
  type EntranceDetails,
} from "@/modules/observations/entrance";
import { accessibilityFeatures, featureAnswers, type FeatureAnswer } from "@/modules/observations/features";
import { maxNoteLength, maxPhotoAltLength, type Answers } from "@/modules/observations/observation";
import { AccessGlyph } from "./access-strip";
import { compressPhoto } from "./compress-photo";

type Action = (state: ObservationFormState, form: FormData) => Promise<ObservationFormState>;

/** Answer cards: the selected one takes its status colour and glyph. */
const answerClass: Record<FeatureAnswer, string> = {
  yes: "has-[:checked]:border-mint has-[:checked]:bg-mint has-[:checked]:text-on-status",
  partly: "has-[:checked]:border-saffron has-[:checked]:bg-saffron has-[:checked]:text-on-status",
  no: "has-[:checked]:border-brick has-[:checked]:bg-brick has-[:checked]:text-white",
  notChecked: "has-[:checked]:border-ink-soft has-[:checked]:bg-ink-soft has-[:checked]:text-paper",
};

/** What a correction starts from: the observation as it was published. */
export interface ObservationFormValues {
  observedOn: string;
  answers: Answers;
  entrance: EntranceDetails;
  note: string | null;
  photoAlt: string | null;
  /** The published photo, already rendered; null when there is none. */
  photo: ReactNode;
}

/** The checklist form, for a new observation or, with `initial`, a correction. */
export function ObservationForm({
  action,
  dict,
  today,
  earliest,
  displayName,
  placeName,
  changePlaceHref,
  initial,
}: {
  action: Action;
  dict: Pick<Dictionary, "observe" | "features" | "answers" | "entrance">;
  today: string;
  earliest: string;
  displayName: string;
  placeName: string;
  /** Left out for a correction: the place cannot change. */
  changePlaceHref?: string;
  initial?: ObservationFormValues;
}) {
  const [state, formAction, pending] = useActionState(action, { errors: [] });
  const summaryRef = useRef<HTMLDivElement>(null);
  const photo = useRef<Blob | null>(null);
  const [photoStatus, setPhotoStatus] = useState<"none" | "preparing" | "ready" | "failed">("none");
  const [photoSize, setPhotoSize] = useState(0);
  const [removePhoto, setRemovePhoto] = useState(false);
  const [entranceAnswer, setEntranceAnswer] = useState<FeatureAnswer>(
    initial?.answers.stepFreeEntrance ?? "notChecked",
  );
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

  const keepsPhoto = Boolean(initial?.photo) && !removePhoto;
  const hasPhoto = photoStatus === "ready" || keepsPhoto;
  const busy = pending || photoStatus === "preparing";

  return (
    <form action={formAction} onSubmit={onSubmit} className="space-y-7 px-5 pt-3 pb-8" noValidate>
      {state.errors.length > 0 && (
        <div ref={summaryRef} tabIndex={-1} role="alert" className="rounded border-2 border-danger p-4">
          <h2 className="text-title-s font-semibold">{t.errorsHeading}</h2>
          <ul className="mt-2 list-disc ps-6">
            {state.errors.map((error) => (
              <li key={error}>{t.errors[error]}</li>
            ))}
          </ul>
        </div>
      )}

      <div>
        <p id="place-label" className="label">
          {t.placeLabel}
        </p>
        <div aria-labelledby="place-label" role="group" className="field mt-2 flex items-center justify-between gap-3">
          <span className="min-w-0 truncate">{placeName}</span>
          {changePlaceHref && (
            <Link href={changePlaceHref} aria-label={t.changePlaceLabel} className="tap-target link justify-end">
              {t.changePlace}
            </Link>
          )}
        </div>
      </div>

      <div>
        <label htmlFor="observedOn" className="label">
          {t.dateLabel}
        </label>
        <p id="observedOn-hint" className="hint">
          {t.dateHint}
        </p>
        <div className="relative mt-2 flex items-center">
          <Calendar size={22} strokeWidth={2} aria-hidden="true" className="pointer-events-none absolute start-4 z-10 text-ink" />
          <input
            id="observedOn"
            name="observedOn"
            type="date"
            defaultValue={initial?.observedOn ?? today}
            min={earliest}
            max={today}
            required
            aria-describedby="observedOn-hint"
            className="field field-date ps-12"
          />
        </div>
      </div>

      <section aria-labelledby="checklist-heading" className="space-y-7">
        <div>
          <h2 id="checklist-heading" className="text-title-m font-semibold">
            {t.checklistHeading}
          </h2>
          <p className="mt-1 text-body-m text-muted">{t.intro}</p>
        </div>
        {accessibilityFeatures.map((feature) => (
          <fieldset key={feature} aria-describedby={`${feature}-hint`}>
            <legend className="text-title-s font-semibold">{dict.features[feature].label}</legend>
            <p id={`${feature}-hint`} className="hint mt-0.5">
              {dict.features[feature].hint}
            </p>
            <div className="mt-2.5 grid grid-cols-4 gap-1.5">
              {featureAnswers.map((answer) => (
                <label
                  key={answer}
                  className={`relative flex min-h-15 cursor-pointer flex-col items-center justify-center gap-0.5 rounded-md border-[1.5px] border-line bg-paper px-1 text-center text-caption font-bold text-ink-soft has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-ink ${answerClass[answer]}`}
                >
                  <input
                    type="radio"
                    name={`answer.${feature}`}
                    value={answer}
                    defaultChecked={answer === (initial?.answers[feature] ?? "notChecked")}
                    onChange={feature === "stepFreeEntrance" ? () => setEntranceAnswer(answer) : undefined}
                    // Transparent over the whole card: taps, and touch
                    // exploration by screen readers, land on the radio itself.
                    className="peer absolute inset-0 m-0 size-full cursor-pointer appearance-none opacity-0"
                  />
                  <span aria-hidden="true" className="hidden peer-checked:block">
                    <AccessGlyph state={answer} size={18} />
                  </span>
                  {dict.answers[answer]}
                </label>
              ))}
            </div>
            {feature === "stepFreeEntrance" && asksEntranceDetails(entranceAnswer) && (
              <div className="mt-4 space-y-4 border-s-4 border-line ps-4">
                <DetailChoice
                  name="entrance.steps"
                  legend={dict.entrance.stepsLegend}
                  options={entranceStepCounts.map((value) => ({ value, label: dict.entrance.steps[value] }))}
                  selected={initial?.entrance.steps ?? "notChecked"}
                />
                <DetailChoice
                  name="entrance.ramp"
                  legend={dict.entrance.rampLegend}
                  options={entranceRamps.map((value) => ({ value, label: dict.entrance.ramp[value] }))}
                  selected={initial?.entrance.ramp ?? "notChecked"}
                />
              </div>
            )}
          </fieldset>
        ))}
      </section>

      <div>
        <p id="photo-label" className="label">
          {t.photoLabel}
        </p>
        {initial?.photo && photoStatus !== "ready" && (
          <div className="mt-2 space-y-3">
            {!removePhoto && initial.photo}
            <label className="flex min-h-12 cursor-pointer items-center gap-3">
              <input
                type="checkbox"
                name="removePhoto"
                checked={removePhoto}
                onChange={(e) => setRemovePhoto(e.currentTarget.checked)}
                className="size-6 shrink-0 accent-[var(--ink)]"
              />
              <span>{t.photoRemove}</span>
            </label>
          </div>
        )}
        <label
          htmlFor="photo"
          className="mt-2 flex min-h-28 cursor-pointer flex-col items-center justify-center gap-2 rounded-md border-[1.5px] border-dashed border-line-strong bg-mist px-4 text-center has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-ink"
        >
          <input
            id="photo"
            name="photo"
            type="file"
            accept="image/*"
            aria-labelledby="photo-label"
            aria-describedby="photo-hint photo-status"
            onChange={(e) => onPhotoChange(e.currentTarget.files?.[0])}
            className="sr-only"
          />
          <Camera size={26} strokeWidth={2} aria-hidden="true" />
          <span className="text-body-m font-semibold">{hasPhoto ? t.photoChange : t.photoAdd}</span>
        </label>
        <p id="photo-hint" className="hint mt-2">
          {t.photoHint}
        </p>
        <p id="photo-status" role="status" className="text-body-m font-semibold not-empty:mt-2">
          {photoStatus === "preparing" && t.photoPreparing}
          {photoStatus === "ready" && format(t.photoReady, { size: photoSize })}
          {photoStatus === "failed" && t.errors.photoInvalid}
        </p>
        {/* A description only matters once there is a photo to describe. */}
        <div className={hasPhoto ? "mt-4" : "hidden"}>
          <label htmlFor="photoAlt" className="label">
            {t.photoAltLabel}
          </label>
          <p id="photoAlt-hint" className="hint">
            {t.photoAltHint}
          </p>
          <input
            id="photoAlt"
            name="photoAlt"
            type="text"
            maxLength={maxPhotoAltLength}
            defaultValue={initial?.photoAlt ?? undefined}
            aria-describedby="photoAlt-hint"
            className="field mt-2"
          />
        </div>
      </div>

      <div>
        <label htmlFor="note" className="label">
          {t.noteLabel}
        </label>
        <p id="note-hint" className="hint">
          {format(t.noteHint, { max: maxNoteLength })}
        </p>
        <textarea
          id="note"
          name="note"
          rows={4}
          maxLength={maxNoteLength}
          defaultValue={initial?.note ?? undefined}
          placeholder={t.notePlaceholder}
          aria-describedby="note-hint"
          className="field mt-2 min-h-30 py-3.5"
        />
      </div>

      <label className="flex cursor-pointer items-start gap-3">
        <input type="checkbox" name="firstHand" required defaultChecked={Boolean(initial)} className="mt-0.5 size-6 shrink-0 accent-[var(--ink)]" />
        <span>{t.firstHand}</span>
      </label>

      <p className="hint">{format(initial ? t.correctionNotice : t.publicNotice, { name: displayName })}</p>

      <button type="submit" disabled={busy} aria-disabled={busy} className="btn btn-primary w-full">
        {initial ? (pending ? t.saving : t.save) : pending ? t.submitting : t.submit}
      </button>
    </form>
  );
}

/** A follow-up question. One neutral colour: no answer here is a verdict. */
function DetailChoice({
  name,
  legend,
  options,
  selected,
}: {
  name: string;
  legend: string;
  options: { value: string; label: string }[];
  selected: string;
}) {
  return (
    <fieldset>
      <legend className="text-body-m font-semibold">{legend}</legend>
      <div className="mt-2 flex flex-wrap gap-1.5">
        {options.map(({ value, label }) => (
          <label
            key={value}
            className={`relative flex min-h-12 cursor-pointer items-center justify-center rounded-md border-[1.5px] border-line bg-paper px-3.5 text-center text-caption font-bold text-ink-soft has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-ink ${answerClass.notChecked}`}
          >
            <input
              type="radio"
              name={name}
              value={value}
              defaultChecked={value === selected}
              className="absolute inset-0 m-0 size-full cursor-pointer appearance-none opacity-0"
            />
            {label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

"use client";

import Link from "next/link";
import { startTransition, useActionState, useEffect, useRef, type FormEvent } from "react";
import type { PlaceSuggestionState } from "@/app/[lang]/places/new/actions";
import type { Dictionary } from "@/i18n/dictionaries";
import { placeCategories } from "@/modules/places/categories";
import { maxAddressLength, placeNameLength } from "@/modules/places/suggestion";
import { LocationPicker } from "./location-picker";

type Action = (state: PlaceSuggestionState, form: FormData) => Promise<PlaceSuggestionState>;

const inputClass = "field mt-2";

export function PlaceSuggestionForm({
  action,
  lang,
  dict,
  initial,
}: {
  action: Action;
  lang: string;
  dict: Pick<Dictionary, "newPlace" | "categories">;
  initial: { name: string; lat: number | null; lng: number | null };
}) {
  const [state, formAction, pending] = useActionState(action, { errors: [] });
  const summary = useRef<HTMLDivElement>(null);
  const t = dict.newPlace;

  useEffect(() => {
    if (state.errors.length > 0 || state.nearby) summary.current?.focus();
  }, [state]);

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    // Submitting by hand keeps what was typed if the server answers back.
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    startTransition(() => formAction(form));
  }

  const start = initial.lat !== null && initial.lng !== null ? { lat: initial.lat, lng: initial.lng } : null;
  const locationError = state.errors.find((e) => e === "noLocation" || e === "outsideArea");

  return (
    <form action={formAction} onSubmit={onSubmit} noValidate className="mt-6 space-y-6">
      {state.errors.length > 0 && (
        <div
          ref={summary}
          tabIndex={-1}
          role="alert"
          className="rounded border-2 border-danger p-4"
        >
          <h2 className="text-title-s font-semibold">{t.errorsHeading}</h2>
          <ul className="mt-2 list-disc ps-6">
            {state.errors.map((error) => (
              <li key={error} id={error === locationError ? "location-error" : undefined}>
                {t.errors[error]}
              </li>
            ))}
          </ul>
        </div>
      )}

      {state.nearby && state.errors.length === 0 && (
        <div ref={summary} tabIndex={-1} role="alert" className="rounded border-2 border-ink p-4">
          <h2 className="text-title-s font-semibold">{t.nearbyHeading}</h2>
          <p className="mt-1">{t.nearbyIntro}</p>
          <ul className="mt-2 divide-y divide-line">
            {state.nearby.map((place) => (
              <li key={place.id} className="py-2">
                <span className="label">{place.name}</span>
                <span className="hint block">{dict.categories[place.category]}</span>
                <Link href={`/${lang}/places/${place.id}/observe`} className="tap-target link">
                  {t.observeThisOne}
                </Link>
              </li>
            ))}
          </ul>
          <label className="tap-target mt-2 items-start gap-3">
            <input type="checkbox" name="notListed" className="mt-1 size-5 shrink-0 accent-[var(--ink)]" />
            <span>{t.notListed}</span>
          </label>
        </div>
      )}

      <div>
        <label htmlFor="name" className="label">
          {t.nameLabel}
        </label>
        <p id="name-hint" className="hint">
          {t.nameHint}
        </p>
        <input
          id="name"
          name="name"
          type="text"
          defaultValue={initial.name}
          minLength={placeNameLength.min}
          maxLength={placeNameLength.max}
          required
          aria-describedby="name-hint"
          className={inputClass}
        />
      </div>

      <div>
        <label htmlFor="category" className="label">
          {t.categoryLabel}
        </label>
        <select id="category" name="category" required defaultValue="" className={inputClass}>
          <option value="" disabled>
            {t.categoryPlaceholder}
          </option>
          {placeCategories.map((category) => (
            <option key={category} value={category}>
              {dict.categories[category]}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label htmlFor="address" className="label">
          {t.addressLabel}
        </label>
        <p id="address-hint" className="hint">
          {t.addressHint}
        </p>
        <input
          id="address"
          name="address"
          type="text"
          maxLength={maxAddressLength}
          autoComplete="off"
          aria-describedby="address-hint"
          className={inputClass}
        />
      </div>

      <LocationPicker
        initial={start}
        strings={t.location}
        errorId={locationError ? "location-error" : undefined}
      />

      <p>{t.publicNotice}</p>

      <button
        type="submit"
        disabled={pending}
        className="btn btn-primary w-full"
      >
        {pending ? t.submitting : t.submit}
      </button>
    </form>
  );
}

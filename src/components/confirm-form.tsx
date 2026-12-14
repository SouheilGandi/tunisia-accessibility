"use client";

import { useActionState, useId } from "react";
import type { ConfirmState } from "@/app/[lang]/places/[id]/actions";
import type { Dictionary } from "@/i18n/dictionaries";

type Action = (state: ConfirmState, form: FormData) => Promise<ConfirmState>;

/** "Confirm (I was there too)": the only endorsement, with its own date. */
export function ConfirmForm({
  action,
  dict,
  observedOn,
  today,
}: {
  action: Action;
  dict: Dictionary["confirm"];
  observedOn: string;
  today: string;
}) {
  const [state, formAction, pending] = useActionState(action, {});
  const id = useId();

  if (state.done) {
    return (
      <p role="status" className="mt-3 font-medium">
        {dict.done}
      </p>
    );
  }

  return (
    <details className="mt-3" open={Boolean(state.error)}>
      <summary className="tap-target cursor-pointer font-medium underline">{dict.summary}</summary>
      <form action={formAction} className="mt-2 space-y-2">
        <p id={`${id}-hint`} className="text-sm opacity-80">
          {dict.hint}
        </p>
        <label htmlFor={`${id}-date`} className="block font-medium">
          {dict.dateLabel}
        </label>
        <div className="flex flex-wrap gap-2">
          <input
            id={`${id}-date`}
            name="confirmedOn"
            type="date"
            defaultValue={today}
            min={observedOn}
            max={today}
            required
            aria-describedby={state.error ? `${id}-hint ${id}-error` : `${id}-hint`}
            aria-invalid={Boolean(state.error)}
            className="min-h-11 rounded border border-black/40 px-3 text-lg dark:border-white/40 dark:bg-transparent"
          />
          <button
            type="submit"
            disabled={pending}
            className="min-h-11 rounded bg-[#0b5394] px-5 text-lg font-medium text-white disabled:opacity-70"
          >
            {dict.submit}
          </button>
        </div>
        {state.error && (
          <p id={`${id}-error`} role="alert" className="font-medium text-[#b3261e] dark:text-[#f2b8b5]">
            {dict.errors[state.error]}
          </p>
        )}
      </form>
    </details>
  );
}

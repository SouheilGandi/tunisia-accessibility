"use client";

import { CheckCheck } from "lucide-react";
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
      <p role="status" className="text-body-m font-semibold">
        {dict.done}
      </p>
    );
  }

  return (
    <details className="group" open={Boolean(state.error)}>
      <summary className="btn btn-secondary btn-small cursor-pointer list-none [&::-webkit-details-marker]:hidden">
        <CheckCheck size={20} strokeWidth={2} aria-hidden="true" />
        {dict.summary}
      </summary>
      <form action={formAction} className="mt-3 space-y-2">
        <p id={`${id}-hint`} className="hint">
          {dict.hint}
        </p>
        <label htmlFor={`${id}-date`} className="label">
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
            className="field w-auto min-h-13"
          />
          <button type="submit" disabled={pending} className="btn btn-primary">
            {dict.submit}
          </button>
        </div>
        {state.error && (
          <p id={`${id}-error`} role="alert" className="font-semibold text-danger">
            {dict.errors[state.error]}
          </p>
        )}
      </form>
    </details>
  );
}

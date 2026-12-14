"use client";

import { useActionState } from "react";
import type { PseudonymState } from "@/app/[lang]/pseudonym/actions";
import type { Dictionary } from "@/i18n/dictionaries";
import { pseudonymLength } from "@/modules/contributors/pseudonym";

type Action = (state: PseudonymState, form: FormData) => Promise<PseudonymState>;

export function PseudonymForm({
  action,
  dict,
  current,
}: {
  action: Action;
  dict: Dictionary["pseudonym"];
  current: string | null;
}) {
  const [state, formAction, pending] = useActionState(action, {});
  return (
    <form action={formAction} className="mt-6 space-y-3">
      <div>
        <label htmlFor="displayName" className="block font-medium">
          {dict.label}
        </label>
        <p id="displayName-hint" className="text-sm opacity-80">
          {dict.hint}
        </p>
        <input
          id="displayName"
          name="displayName"
          type="text"
          autoComplete="nickname"
          // Re-render with what was typed after a server-side error.
          key={state.value ?? current ?? ""}
          defaultValue={state.value ?? current ?? ""}
          minLength={pseudonymLength.min}
          maxLength={pseudonymLength.max}
          required
          aria-describedby={state.error ? "displayName-hint displayName-error" : "displayName-hint"}
          aria-invalid={Boolean(state.error)}
          className="mt-1 min-h-11 w-full max-w-sm rounded border border-black/40 px-3 text-lg dark:border-white/40 dark:bg-transparent"
        />
      </div>
      {state.error && (
        <p id="displayName-error" role="alert" className="font-medium text-[#b3261e] dark:text-[#f2b8b5]">
          {dict.errors[state.error]}
        </p>
      )}
      <button
        type="submit"
        disabled={pending}
        className="min-h-11 rounded bg-[#0b5394] px-5 text-lg font-medium text-white disabled:opacity-70"
      >
        {dict.submit}
      </button>
    </form>
  );
}

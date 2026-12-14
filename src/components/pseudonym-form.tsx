"use client";

import { useActionState } from "react";
import type { PseudonymState } from "@/app/[lang]/pseudonym/actions";
import type { Dictionary } from "@/i18n/dictionaries";
import { pseudonymLength } from "@/modules/contributors/pseudonym";
import { AvatarPicker } from "./account-forms";

type Action = (state: PseudonymState, form: FormData) => Promise<PseudonymState>;

export function PseudonymForm({
  action,
  dict,
  avatarNames,
  current,
  currentAvatar,
}: {
  action: Action;
  dict: Dictionary["pseudonym"];
  avatarNames: Dictionary["avatars"];
  current: string | null;
  currentAvatar: string | null;
}) {
  const [state, formAction, pending] = useActionState(action, {});
  const pseudonymError = state.error && state.error !== "chooseAvatar" ? dict.errors[state.error] : undefined;
  return (
    <form action={formAction} className="mt-6 space-y-5">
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
          aria-describedby={pseudonymError ? "displayName-hint displayName-error" : "displayName-hint"}
          aria-invalid={Boolean(pseudonymError)}
          className="mt-1 min-h-11 w-full max-w-sm rounded border border-black/40 px-3 text-lg dark:border-white/40 dark:bg-transparent"
        />
      </div>
      {pseudonymError && (
        <p id="displayName-error" role="alert" className="font-medium text-[#b3261e] dark:text-[#f2b8b5]">
          {pseudonymError}
        </p>
      )}
      <AvatarPicker
        key={state.avatar ?? currentAvatar ?? ""}
        legend={dict.avatarLegend}
        names={avatarNames}
        defaultValue={state.avatar ?? currentAvatar ?? undefined}
        error={state.error === "chooseAvatar" ? dict.errors.chooseAvatar : undefined}
      />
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

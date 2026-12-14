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
        <label htmlFor="displayName" className="label">
          {dict.label}
        </label>
        <p id="displayName-hint" className="hint">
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
          className="field mt-2"
        />
      </div>
      {pseudonymError && (
        <p id="displayName-error" role="alert" className="font-semibold text-danger">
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
        className="btn btn-primary w-full"
      >
        {dict.submit}
      </button>
    </form>
  );
}

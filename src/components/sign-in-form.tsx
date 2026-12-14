"use client";

import { useActionState } from "react";
import type { EmailSignInState } from "@/app/[lang]/sign-in/actions";
import type { Dictionary } from "@/i18n/dictionaries";
import { format } from "@/i18n/format";

type Action = (state: EmailSignInState, form: FormData) => Promise<EmailSignInState>;

const inputClass =
  "min-h-11 w-full max-w-sm rounded border border-black/40 px-3 text-lg dark:border-white/40 dark:bg-transparent";
const buttonClass =
  "min-h-11 rounded bg-[#0b5394] px-5 text-lg font-medium text-white disabled:opacity-70";

export function EmailSignInForm({ action, dict }: { action: Action; dict: Dictionary["signIn"] }) {
  const [state, formAction, pending] = useActionState(action, { step: "email" });
  const error = state.error && (
    <p id="signin-error" role="alert" className="font-medium text-[#b3261e] dark:text-[#f2b8b5]">
      {dict.errors[state.error]}
    </p>
  );

  if (state.step === "code") {
    return (
      <form action={formAction} className="mt-3 space-y-3">
        <input type="hidden" name="email" value={state.email} />
        <div>
          <label htmlFor="otp" className="block font-medium">
            {dict.codeLabel}
          </label>
          <p id="otp-hint" className="text-sm opacity-80">
            {format(dict.codeHint, { email: state.email ?? "" })}
          </p>
          <input
            id="otp"
            name="otp"
            type="text"
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="[0-9]*"
            maxLength={6}
            required
            // Focus follows the step the person just asked for.
            autoFocus
            aria-describedby={state.error ? "otp-hint signin-error" : "otp-hint"}
            aria-invalid={Boolean(state.error)}
            className={`${inputClass} mt-1`}
          />
        </div>
        {error}
        <div className="flex flex-wrap gap-3">
          <button type="submit" name="intent" value="verify" disabled={pending} className={buttonClass}>
            {dict.verify}
          </button>
          <button
            type="submit"
            name="intent"
            value="restart"
            formNoValidate
            className="tap-target underline"
          >
            {dict.otherEmail}
          </button>
        </div>
      </form>
    );
  }

  return (
    <form action={formAction} className="mt-3 space-y-3">
      <div>
        <label htmlFor="email" className="block font-medium">
          {dict.emailLabel}
        </label>
        <input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          defaultValue={state.email}
          required
          aria-describedby={state.error ? "signin-error" : undefined}
          aria-invalid={Boolean(state.error)}
          className={`${inputClass} mt-1`}
        />
      </div>
      {error}
      <button type="submit" name="intent" value="send" disabled={pending} className={buttonClass}>
        {dict.sendCode}
      </button>
    </form>
  );
}

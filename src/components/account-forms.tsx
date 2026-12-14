"use client";

import Link from "next/link";
import { useActionState, useEffect, useId, useRef, useState } from "react";
import type { ResetState } from "@/app/[lang]/forgot-password/actions";
import type { ConfirmEmailState, SignInState } from "@/app/[lang]/sign-in/actions";
import type { SignUpFormError, SignUpState } from "@/app/[lang]/sign-up/actions";
import type { Dictionary } from "@/i18n/dictionaries";
import { format } from "@/i18n/format";
import { avatarIds, type AvatarId } from "@/modules/accounts/avatars";
import { passwordLength } from "@/modules/accounts/credentials";
import { pseudonymLength } from "@/modules/contributors/pseudonym";
import { Avatar } from "./avatar";

type Action<S> = (state: S, form: FormData) => Promise<S>;

const inputClass =
  "mt-1 min-h-11 w-full max-w-sm rounded border border-black/40 px-3 text-lg dark:border-white/40 dark:bg-transparent";
const buttonClass =
  "min-h-11 rounded bg-[#0b5394] px-5 text-lg font-medium text-white disabled:opacity-70";
const errorClass = "font-medium text-[#b3261e] dark:text-[#f2b8b5]";

/** Codes are valid this long; matches src/server/email.ts. */
const codeMinutes = 10;

function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null;
  return (
    <p id={id} className={`mt-1 ${errorClass}`}>
      {message}
    </p>
  );
}

const describedBy = (...ids: (string | false | undefined)[]) => ids.filter(Boolean).join(" ") || undefined;

/**
 * A password input with a "show password" box: typing a password blind on
 * a phone is hard, more so with limited hand movement. Pasting and password
 * managers work (autocomplete is set).
 */
function PasswordField({
  id,
  label,
  hint,
  error,
  autoComplete,
  showLabel,
}: {
  id: string;
  label: string;
  hint?: string;
  error?: string;
  autoComplete: "current-password" | "new-password";
  showLabel: string;
}) {
  const [visible, setVisible] = useState(false);
  return (
    <div>
      <label htmlFor={id} className="block font-medium">
        {label}
      </label>
      {hint && (
        <p id={`${id}-hint`} className="text-sm opacity-80">
          {hint}
        </p>
      )}
      <input
        id={id}
        name="password"
        type={visible ? "text" : "password"}
        autoComplete={autoComplete}
        minLength={autoComplete === "new-password" ? passwordLength.min : undefined}
        maxLength={passwordLength.max}
        required
        aria-invalid={Boolean(error)}
        aria-describedby={describedBy(hint && `${id}-hint`, error && `${id}-error`)}
        className={inputClass}
      />
      <FieldError id={`${id}-error`} message={error} />
      <label className="tap-target mt-1 inline-flex items-center gap-2">
        <input type="checkbox" checked={visible} onChange={(e) => setVisible(e.target.checked)} className="size-5" />
        {showLabel}
      </label>
    </div>
  );
}

/** Ready-made avatars as a radio group: each option has a visible name. */
export function AvatarPicker({
  legend,
  names,
  defaultValue,
  error,
}: {
  legend: string;
  names: Dictionary["avatars"];
  defaultValue?: string;
  error?: string;
}) {
  const id = useId();
  return (
    <fieldset aria-describedby={error ? `${id}-error` : undefined}>
      <legend className="font-medium">{legend}</legend>
      <FieldError id={`${id}-error`} message={error} />
      <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4">
        {avatarIds.map((avatar) => (
          <label
            key={avatar}
            className="flex min-h-11 cursor-pointer items-center gap-2 rounded border border-black/20 p-2 has-checked:border-2 has-checked:border-[#0b5394] has-focus-visible:outline-2 has-focus-visible:outline-offset-2 dark:border-white/25 dark:has-checked:border-[#9ec5f8]"
          >
            <input
              id={`avatar-${avatar}`}
              type="radio"
              name="avatar"
              value={avatar}
              defaultChecked={avatar === defaultValue}
              required
              className="size-5 shrink-0"
            />
            <Avatar id={avatar} size={36} />
            <span className="min-w-0 text-sm break-words">{names[avatar]}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function ConfirmEmailForm({
  action,
  email,
  dict,
  maybeExisting = false,
}: {
  action: Action<ConfirmEmailState>;
  email: string;
  dict: Dictionary["confirmEmail"];
  /** After sign-up, the address may belong to an existing account. */
  maybeExisting?: boolean;
}) {
  const [state, formAction, pending] = useActionState(action, { email });
  return (
    <form action={formAction} className="mt-4 space-y-3">
      <div>
        <label htmlFor="otp" className="block font-medium">
          {dict.codeLabel}
        </label>
        <p id="otp-hint" className="text-sm opacity-80">
          {format(dict.codeHint, { email, minutes: codeMinutes })}
          {maybeExisting && ` ${dict.existingHint}`}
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
          // Focus follows the step the person just reached.
          autoFocus
          aria-invalid={state.error === "invalidCode"}
          aria-describedby={describedBy("otp-hint", state.error && "otp-error")}
          className={inputClass}
        />
      </div>
      {state.error && (
        <p id="otp-error" role="alert" className={errorClass}>
          {dict.errors[state.error]}
        </p>
      )}
      {state.resent && !state.error && <p role="status">{dict.resent}</p>}
      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" name="intent" value="confirm" disabled={pending} className={buttonClass}>
          {dict.submit}
        </button>
        <button type="submit" name="intent" value="resend" formNoValidate disabled={pending} className="tap-target underline">
          {dict.resend}
        </button>
      </div>
    </form>
  );
}

export function SignInForm({
  action,
  confirmAction,
  dict,
  confirmDict,
  forgotHref,
}: {
  action: Action<SignInState>;
  confirmAction: Action<ConfirmEmailState>;
  dict: Dictionary["signIn"];
  confirmDict: Dictionary["confirmEmail"];
  forgotHref: string;
}) {
  const [state, formAction, pending] = useActionState(action, {});
  if (state.confirmEmail) {
    return (
      <section aria-labelledby="confirm-heading" className="mt-4">
        <h2 id="confirm-heading" className="text-xl font-semibold">
          {dict.confirmHeading}
        </h2>
        <ConfirmEmailForm action={confirmAction} email={state.confirmEmail} dict={confirmDict} />
      </section>
    );
  }
  const error = state.error && dict.errors[state.error];
  return (
    <form action={formAction} className="mt-4 space-y-3">
      <div>
        <label htmlFor="identifier" className="block font-medium">
          {dict.identifierLabel}
        </label>
        <input
          id="identifier"
          name="identifier"
          type="text"
          autoComplete="username"
          autoCapitalize="none"
          spellCheck={false}
          required
          key={state.identifier ?? ""}
          defaultValue={state.identifier}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? "signin-error" : undefined}
          className={inputClass}
        />
      </div>
      <PasswordField
        id="password"
        label={dict.passwordLabel}
        autoComplete="current-password"
        showLabel={dict.showPassword}
      />
      {error && (
        <p id="signin-error" role="alert" className={errorClass}>
          {error}
        </p>
      )}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <button type="submit" disabled={pending} className={buttonClass}>
          {dict.submit}
        </button>
        <Link href={forgotHref} className="tap-target underline">
          {dict.forgotPassword}
        </Link>
      </div>
    </form>
  );
}

export function SignUpForm({
  action,
  confirmAction,
  dict,
  confirmDict,
  avatarNames,
  showPasswordLabel,
}: {
  action: Action<SignUpState>;
  confirmAction: Action<ConfirmEmailState>;
  dict: Dictionary["signUp"];
  confirmDict: Dictionary["confirmEmail"];
  avatarNames: Dictionary["avatars"];
  showPasswordLabel: string;
}) {
  const [state, formAction, pending] = useActionState(action, { step: "form" });
  const summaryRef = useRef<HTMLDivElement>(null);
  const errors = state.errors ?? [];

  // Move focus to the error summary so screen reader users hear it.
  useEffect(() => {
    if ((state.errors ?? []).length > 0) summaryRef.current?.focus();
  }, [state]);

  if (state.step === "confirm" && state.email) {
    return <ConfirmEmailForm action={confirmAction} email={state.email} dict={confirmDict} maybeExisting />;
  }

  const messageFor = (field: SignUpFormError["field"]) => {
    const found = errors.find((e) => e.field === field);
    return found && dict.errors[found.error];
  };
  const fieldIds: Record<SignUpFormError["field"], string> = {
    displayName: "displayName",
    email: "email",
    password: "password",
    avatar: "avatar-jasmine",
    form: "signup-summary",
  };
  // Keep the avatar chosen before an error; a first-time visitor picks one.
  const defaultAvatar = state.values?.avatar as AvatarId | undefined;

  return (
    <form action={formAction} className="mt-6 space-y-5" noValidate>
      {errors.length > 0 && (
        <div
          id="signup-summary"
          ref={summaryRef}
          tabIndex={-1}
          role="alert"
          className="rounded border-2 border-[#b3261e] p-4 dark:border-[#f2b8b5]"
        >
          <p className="font-semibold">{dict.errorSummary}</p>
          <ul className="mt-2 list-disc ps-5">
            {errors.map((e) => (
              <li key={e.field}>
                {e.field === "form" ? (
                  dict.errors[e.error]
                ) : (
                  <a href={`#${fieldIds[e.field]}`} className="underline">
                    {dict.errors[e.error]}
                  </a>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
      <div>
        <label htmlFor="displayName" className="block font-medium">
          {dict.displayNameLabel}
        </label>
        <p id="displayName-hint" className="text-sm opacity-80">
          {dict.displayNameHint}
        </p>
        <input
          id="displayName"
          name="displayName"
          type="text"
          autoComplete="nickname"
          minLength={pseudonymLength.min}
          maxLength={pseudonymLength.max}
          required
          key={`d-${state.values?.displayName ?? ""}`}
          defaultValue={state.values?.displayName}
          aria-invalid={Boolean(messageFor("displayName"))}
          aria-describedby={describedBy("displayName-hint", messageFor("displayName") && "displayName-error")}
          className={inputClass}
        />
        <FieldError id="displayName-error" message={messageFor("displayName")} />
      </div>
      <div>
        <label htmlFor="email" className="block font-medium">
          {dict.emailLabel}
        </label>
        <p id="email-hint" className="text-sm opacity-80">
          {dict.emailHint}
        </p>
        <input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          required
          key={`e-${state.values?.email ?? ""}`}
          defaultValue={state.values?.email}
          aria-invalid={Boolean(messageFor("email"))}
          aria-describedby={describedBy("email-hint", messageFor("email") && "email-error")}
          className={inputClass}
        />
        <FieldError id="email-error" message={messageFor("email")} />
      </div>
      <PasswordField
        id="password"
        label={dict.passwordLabel}
        hint={dict.passwordHint}
        error={messageFor("password")}
        autoComplete="new-password"
        showLabel={showPasswordLabel}
      />
      <AvatarPicker
        key={`a-${defaultAvatar ?? ""}`}
        legend={dict.avatarLegend}
        names={avatarNames}
        defaultValue={defaultAvatar}
        error={messageFor("avatar")}
      />
      <button type="submit" disabled={pending} className={buttonClass}>
        {dict.submit}
      </button>
    </form>
  );
}

export function ResetPasswordForm({
  action,
  dict,
  showPasswordLabel,
}: {
  action: Action<ResetState>;
  dict: Dictionary["forgotPassword"];
  showPasswordLabel: string;
}) {
  const [state, formAction, pending] = useActionState(action, { step: "email" });
  const error = state.error && dict.errors[state.error];
  const passwordError = state.error === "passwordTooShort" || state.error === "passwordTooLong";

  if (state.step === "code" && state.email) {
    return (
      <form action={formAction} className="mt-4 space-y-3">
        <div>
          <label htmlFor="otp" className="block font-medium">
            {dict.codeLabel}
          </label>
          <p id="otp-hint" className="text-sm opacity-80">
            {format(dict.codeHint, { email: state.email, minutes: codeMinutes })}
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
            autoFocus
            aria-invalid={state.error === "invalidCode"}
            aria-describedby={describedBy("otp-hint", state.error === "invalidCode" && "reset-error")}
            className={inputClass}
          />
        </div>
        <PasswordField
          id="new-password"
          label={dict.newPasswordLabel}
          error={passwordError ? error : undefined}
          autoComplete="new-password"
          showLabel={showPasswordLabel}
        />
        {error && !passwordError && (
          <p id="reset-error" role="alert" className={errorClass}>
            {error}
          </p>
        )}
        <div className="flex flex-wrap items-center gap-3">
          <button type="submit" name="intent" value="save" disabled={pending} className={buttonClass}>
            {dict.submit}
          </button>
          <button type="submit" name="intent" value="restart" formNoValidate className="tap-target underline">
            {dict.otherEmail}
          </button>
        </div>
      </form>
    );
  }

  return (
    <form action={formAction} className="mt-4 space-y-3">
      <div>
        <label htmlFor="email" className="block font-medium">
          {dict.emailLabel}
        </label>
        <input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          required
          defaultValue={state.email}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? "reset-error" : undefined}
          className={inputClass}
        />
      </div>
      {error && (
        <p id="reset-error" role="alert" className={errorClass}>
          {error}
        </p>
      )}
      <button type="submit" name="intent" value="send" disabled={pending} className={buttonClass}>
        {dict.send}
      </button>
    </form>
  );
}

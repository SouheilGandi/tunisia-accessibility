"use server";

import { APIError } from "better-auth/api";
import type { Locale } from "@/i18n/config";
import { validateSignUp, type SignUpError } from "@/modules/accounts/credentials";
import { attemptGuard } from "@/server/accounts/limits";
import { accountExists, pseudonymTaken } from "@/server/accounts/repository";
import { auth } from "@/server/auth";
import { db } from "@/server/db/client";
import { sendAccountExistsNotice } from "@/server/email";
import { serverEnv } from "@/server/env";

export type SignUpFormError =
  | SignUpError
  | { field: "displayName"; error: "taken" }
  | { field: "form"; error: "tooMany" };

export interface SignUpState {
  step: "form" | "confirm";
  /** Typed values to show again after an error. Never the password. */
  values?: { displayName: string; email: string; avatar: string };
  errors?: SignUpFormError[];
  /** Where the confirmation code went. */
  email?: string;
}

/**
 * Creates the account, then sends a code to confirm the email. If the email
 * already has an account, its owner gets a notice instead and the form
 * looks the same, so nobody learns who has an account here.
 */
export async function signUp(_lang: Locale, _prev: SignUpState, form: FormData): Promise<SignUpState> {
  const input = {
    displayName: String(form.get("displayName") ?? ""),
    email: String(form.get("email") ?? ""),
    password: String(form.get("password") ?? ""),
    avatar: String(form.get("avatar") ?? ""),
  };
  const values = { displayName: input.displayName, email: input.email, avatar: input.avatar };
  const result = validateSignUp(input);
  if (!result.ok) return { step: "form", values, errors: result.errors };
  const { displayName, email, password, avatar } = result.value;

  if (await pseudonymTaken(db(), displayName)) {
    return { step: "form", values, errors: [{ field: "displayName", error: "taken" }] };
  }
  const guard = await attemptGuard("emailSent", email);
  if (guard.limited) return { step: "form", values, errors: [{ field: "form", error: "tooMany" }] };
  await guard.record();

  if (await accountExists(db(), email)) {
    await notifyExistingAccount(email);
    return { step: "confirm", email };
  }
  try {
    // Sends the confirmation code (emailVerification.sendOnSignUp).
    await auth().api.signUpEmail({ body: { email, password, name: "", displayName, avatar } });
  } catch (error) {
    if (isUniqueViolation(error)) {
      // Taken between the check above and now.
      return { step: "form", values, errors: [{ field: "displayName", error: "taken" }] };
    }
    if (error instanceof APIError && (error.body as { code?: string } | undefined)?.code?.includes("ALREADY_EXISTS")) {
      await notifyExistingAccount(email);
      return { step: "confirm", email };
    }
    throw error;
  }
  return { step: "confirm", email };
}

async function notifyExistingAccount(email: string) {
  try {
    await sendAccountExistsNotice(email, serverEnv().BETTER_AUTH_URL);
  } catch (error) {
    // Same screen either way; a lost notice only costs its owner a hint.
    console.error(error);
  }
}

function isUniqueViolation(error: unknown): boolean {
  // Drizzle wraps driver errors; the Postgres code may sit on the cause.
  for (let e = error; e && typeof e === "object"; e = (e as { cause?: unknown }).cause) {
    if ((e as { code?: string }).code === "23505") return true;
  }
  return false;
}

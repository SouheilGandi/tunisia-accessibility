"use server";

import { APIError } from "better-auth/api";
import { headers } from "next/headers";
import { redirect, RedirectType } from "next/navigation";
import { safeReturnPath, type Locale } from "@/i18n/config";
import { parseIdentifier } from "@/modules/accounts/credentials";
import { attemptGuard } from "@/server/accounts/limits";
import { emailForPseudonym } from "@/server/accounts/repository";
import { auth } from "@/server/auth";
import { db } from "@/server/db/client";

export interface SignInState {
  /** What was typed in "Email or pseudonym", kept after an error. */
  identifier?: string;
  error?: "invalid" | "tooMany" | "sendFailed";
  /** The password was right but the email is not confirmed yet. */
  confirmEmail?: string;
}

/** Better Auth's error code, or undefined for anything that is not its error. */
function authErrorCode(error: unknown): string | undefined {
  return error instanceof APIError ? (error.body as { code?: string } | undefined)?.code : undefined;
}

/**
 * Email or pseudonym, plus password. Wrong passwords are limited per account
 * and per network address, and the message never says which part was wrong
 * or whether the account exists.
 */
export async function passwordSignIn(
  lang: Locale,
  next: string,
  _prev: SignInState,
  form: FormData,
): Promise<SignInState> {
  const raw = String(form.get("identifier") ?? "");
  const password = String(form.get("password") ?? "");
  const identifier = parseIdentifier(raw);
  const email =
    identifier?.kind === "email"
      ? identifier.email
      : identifier
        ? await emailForPseudonym(db(), identifier.pseudonym)
        : null;

  const guard = await attemptGuard("signInFailure", email);
  if (guard.limited) return { identifier: raw, error: "tooMany" };
  if (!email || !password) {
    await guard.record();
    return { identifier: raw, error: "invalid" };
  }

  let displayName: string | null | undefined;
  try {
    const result = await auth().api.signInEmail({
      body: { email, password, rememberMe: true },
      headers: await headers(),
    });
    displayName = (result.user as { displayName?: string | null }).displayName;
  } catch (error) {
    const code = authErrorCode(error);
    // Only reported once the password has been checked.
    if (code === "EMAIL_NOT_VERIFIED") {
      const sent = await sendConfirmationCode(email);
      return sent === "ok" ? { confirmEmail: email } : { identifier: raw, error: sent };
    }
    if (code === undefined) throw error;
    await guard.record();
    return { identifier: raw, error: "invalid" };
  }
  redirect(afterSignIn(lang, next, displayName), RedirectType.replace);
}

export interface ConfirmEmailState {
  email: string;
  error?: "invalidCode" | "tooMany" | "sendFailed";
  resent?: boolean;
}

/** Checks the code sent to confirm an email address, then signs the person in. */
export async function confirmEmail(
  lang: Locale,
  next: string,
  prev: ConfirmEmailState,
  form: FormData,
): Promise<ConfirmEmailState> {
  const { email } = prev;
  if (form.get("intent") === "resend") {
    const sent = await sendConfirmationCode(email);
    return sent === "ok" ? { email, resent: true } : { email, error: sent };
  }
  let displayName: string | null | undefined;
  try {
    const result = await auth().api.verifyEmailOTP({
      body: { email, otp: String(form.get("otp") ?? "").trim() },
      headers: await headers(),
    });
    displayName = (result.user as { displayName?: string | null } | undefined)?.displayName;
  } catch (error) {
    if (authErrorCode(error) === undefined) throw error;
    return { email, error: "invalidCode" };
  }
  redirect(afterSignIn(lang, next, displayName), RedirectType.replace);
}

/** Sends a confirmation code, within the email limits. */
async function sendConfirmationCode(email: string): Promise<"ok" | "tooMany" | "sendFailed"> {
  const guard = await attemptGuard("emailSent", email);
  if (guard.limited) return "tooMany";
  await guard.record();
  try {
    await auth().api.sendVerificationOTP({ body: { email, type: "email-verification" } });
    return "ok";
  } catch (error) {
    console.error(error);
    return "sendFailed";
  }
}

export async function signInWithGoogle(lang: Locale, next: string) {
  const target = safeReturnPath(lang, next);
  const result = await auth().api.signInSocial({
    body: {
      provider: "google",
      // New accounts choose a pseudonym and avatar before anything else.
      callbackURL: target,
      newUserCallbackURL: `/${lang}/pseudonym?next=${encodeURIComponent(target)}`,
      errorCallbackURL: `/${lang}/sign-in?error=google`,
    },
    headers: await headers(),
  });
  if (!result.url) redirect(`/${lang}/sign-in?error=google`);
  redirect(result.url);
}

export async function signOut(lang: Locale) {
  await auth().api.signOut({ headers: await headers() });
  redirect(`/${lang}`);
}

function afterSignIn(lang: Locale, next: string, displayName: string | null | undefined) {
  const target = safeReturnPath(lang, next);
  return displayName ? target : `/${lang}/pseudonym?next=${encodeURIComponent(target)}`;
}

"use server";

import { APIError } from "better-auth/api";
import { headers } from "next/headers";
import { redirect, RedirectType } from "next/navigation";
import { safeReturnPath, type Locale } from "@/i18n/config";
import { normalizeEmail, validatePassword, type PasswordError } from "@/modules/accounts/credentials";
import { attemptGuard } from "@/server/accounts/limits";
import { markEmailVerified } from "@/server/accounts/repository";
import { auth } from "@/server/auth";
import { db } from "@/server/db/client";

export interface ResetState {
  step: "email" | "code";
  email?: string;
  error?: "invalidEmail" | "tooMany" | "sendFailed" | "invalidCode" | PasswordError;
}

/**
 * Forgotten password: a code by email, then a new password. The first step
 * answers the same whether or not the address has an account.
 */
export async function resetPassword(
  lang: Locale,
  next: string,
  prev: ResetState,
  form: FormData,
): Promise<ResetState> {
  const intent = form.get("intent");
  if (intent === "restart") return { step: "email" };

  if (intent === "send") {
    const email = normalizeEmail(String(form.get("email") ?? ""));
    if (!email) return { step: "email", error: "invalidEmail" };
    const guard = await attemptGuard("emailSent", email);
    if (guard.limited) return { step: "email", email, error: "tooMany" };
    await guard.record();
    try {
      await auth().api.requestPasswordResetEmailOTP({ body: { email } });
    } catch (error) {
      console.error(error);
      return { step: "email", email, error: "sendFailed" };
    }
    return { step: "code", email };
  }

  const email = prev.email;
  if (!email) return { step: "email" };
  const password = String(form.get("password") ?? "");
  const valid = validatePassword(password);
  if (!valid.ok) return { step: "code", email, error: valid.errors[0] };
  try {
    await auth().api.resetPasswordEmailOTP({
      body: { email, otp: String(form.get("otp") ?? "").trim(), password },
    });
  } catch (error) {
    if (!(error instanceof APIError)) throw error;
    return { step: "code", email, error: "invalidCode" };
  }
  // The code proved the address, so an unconfirmed account is confirmed too.
  await markEmailVerified(db(), email);

  let displayName: string | null | undefined;
  try {
    const result = await auth().api.signInEmail({
      body: { email, password, rememberMe: true },
      headers: await headers(),
    });
    displayName = (result.user as { displayName?: string | null }).displayName;
  } catch {
    redirect(`/${lang}/sign-in`);
  }
  const target = safeReturnPath(lang, next);
  redirect(displayName ? target : `/${lang}/pseudonym?next=${encodeURIComponent(target)}`, RedirectType.replace);
}

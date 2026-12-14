"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { safeReturnPath, type Locale } from "@/i18n/config";
import { auth } from "@/server/auth";
import { emailConfigured } from "@/server/email";

export interface EmailSignInState {
  step: "email" | "code";
  email?: string;
  error?: "invalidEmail" | "unavailable" | "sendFailed" | "invalidCode";
}

const emailSchema = z.email().max(254);

/**
 * Two-step email sign-in: send a code, then check it. The submit button's
 * `intent` picks the step, so one form state covers both.
 */
export async function emailSignIn(
  lang: Locale,
  next: string,
  _prev: EmailSignInState,
  form: FormData,
): Promise<EmailSignInState> {
  const intent = form.get("intent");
  const email = emailSchema.safeParse(String(form.get("email") ?? "").trim().toLowerCase());
  if (intent === "restart") return { step: "email" };
  if (!email.success) return { step: "email", error: "invalidEmail" };

  if (intent === "send") {
    try {
      await auth().api.sendVerificationOTP({ body: { email: email.data, type: "sign-in" } });
    } catch (error) {
      console.error(error);
      const reason = emailConfigured() || process.env.NODE_ENV !== "production" ? "sendFailed" : "unavailable";
      return { step: "email", email: email.data, error: reason };
    }
    return { step: "code", email: email.data };
  }

  let displayName: string | null | undefined;
  try {
    const result = await auth().api.signInEmailOTP({
      body: { email: email.data, otp: String(form.get("otp") ?? "").trim() },
      headers: await headers(),
    });
    displayName = (result.user as { displayName?: string | null }).displayName;
  } catch {
    return { step: "code", email: email.data, error: "invalidCode" };
  }
  redirect(afterSignIn(lang, next, displayName));
}

export async function signInWithGoogle(lang: Locale, next: string) {
  const target = safeReturnPath(lang, next);
  const result = await auth().api.signInSocial({
    body: {
      provider: "google",
      // New accounts choose a pseudonym before anything else.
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

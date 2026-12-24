import "server-only";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { emailOTP } from "better-auth/plugins";
import { db } from "@/server/db/client";
import { codeLifetimeMinutes, sendAccountCode } from "@/server/email";
import * as schema from "@/server/db/schema";
import { serverEnv } from "@/server/env";

const day = 60 * 60 * 24;

/**
 * Every email and password action goes through our server actions, which
 * apply the limits in src/modules/accounts/limits.ts. Better Auth's own
 * rate limiting only covers HTTP calls, so these are closed to HTTP.
 * Google sign-in still needs its HTTP callback.
 */
const serverActionOnly = [
  "/sign-up/email",
  "/sign-in/email",
  "/sign-in/email-otp",
  "/send-verification-email",
  "/verify-email",
  "/request-password-reset",
  "/reset-password",
  "/change-password",
  "/change-email",
  "/forget-password/email-otp",
  "/email-otp/send-verification-otp",
  "/email-otp/check-verification-otp",
  "/email-otp/verify-email",
  "/email-otp/request-password-reset",
  "/email-otp/reset-password",
  "/email-otp/request-email-change",
  "/email-otp/change-email",
];

function createAuth() {
  const env = serverEnv();
  const google =
    env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET
      ? {
          clientId: env.GOOGLE_CLIENT_ID,
          clientSecret: env.GOOGLE_CLIENT_SECRET,
          // Keep nothing from the Google profile but the verified email:
          // contributors appear only under their pseudonym (ADR 0007).
          mapProfileToUser: () => ({ name: "", image: undefined }),
        }
      : undefined;

  return betterAuth({
    secret: env.BETTER_AUTH_SECRET,
    baseURL: env.BETTER_AUTH_URL,
    database: drizzleAdapter(db(), { provider: "pg", schema }),
    disabledPaths: serverActionOnly,
    user: {
      additionalFields: {
        displayName: { type: "string", required: false, input: true },
        avatar: { type: "string", required: false, input: true },
      },
    },
    // Stay signed in for 90 days, renewed at most once a day while in use,
    // so people who come back regularly never have to sign in again.
    session: { expiresIn: 90 * day, updateAge: day },
    // Better Auth would keep each session's network address and browser.
    // Nothing here uses them, and the privacy page says they are not kept.
    databaseHooks: {
      session: {
        create: { before: async (session) => ({ data: { ...session, ipAddress: null, userAgent: null } }) },
      },
    },
    emailAndPassword: {
      enabled: true,
      requireEmailVerification: true,
      minPasswordLength: 8,
      maxPasswordLength: 128,
    },
    emailVerification: {
      sendOnSignUp: true,
      autoSignInAfterVerification: true,
    },
    socialProviders: google ? { google } : {},
    plugins: [
      emailOTP({
        // Codes confirm an email once and reset passwords; they no longer
        // sign people in or create accounts (ADR 0023).
        overrideDefaultEmailVerification: true,
        disableSignUp: true,
        expiresIn: codeLifetimeMinutes * 60,
        async sendVerificationOTP({ email, otp, type }) {
          if (type !== "email-verification" && type !== "forget-password") return;
          // Throws when delivery fails, so the form can say so.
          await sendAccountCode(email, otp, type === "forget-password" ? "reset" : "verify");
        },
      }),
      nextCookies(),
    ],
  });
}

export type Auth = ReturnType<typeof createAuth>;

let instance: Auth | undefined;

/** Created on first use so builds do not need runtime secrets. */
export function auth(): Auth {
  instance ??= createAuth();
  return instance;
}

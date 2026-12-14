import "server-only";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { emailOTP } from "better-auth/plugins";
import { db } from "@/server/db/client";
import { sendSignInCode } from "@/server/email";
import * as schema from "@/server/db/schema";
import { serverEnv } from "@/server/env";

function createAuth() {
  const env = serverEnv();
  const google =
    env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET
      ? { clientId: env.GOOGLE_CLIENT_ID, clientSecret: env.GOOGLE_CLIENT_SECRET }
      : undefined;

  return betterAuth({
    secret: env.BETTER_AUTH_SECRET,
    baseURL: env.BETTER_AUTH_URL,
    database: drizzleAdapter(db(), { provider: "pg", schema }),
    user: {
      additionalFields: {
        displayName: { type: "string", required: false, input: true },
      },
    },
    socialProviders: google ? { google } : {},
    plugins: [
      emailOTP({
        async sendVerificationOTP({ email, otp }) {
          // Throws when delivery fails, so the form can say so.
          await sendSignInCode(email, otp);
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

import "server-only";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { emailOTP } from "better-auth/plugins";
import { db } from "@/server/db/client";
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
          if (process.env.NODE_ENV !== "production") {
            console.info(`[dev] sign-in code for ${email}: ${otp}`);
            return;
          }
          // Choosing an email provider is an open decision; fail loudly
          // instead of silently dropping sign-in codes.
          throw new Error("Email delivery is not configured yet.");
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

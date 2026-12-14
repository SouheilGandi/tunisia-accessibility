import { randomUUID } from "node:crypto";
import type { BrowserContext } from "@playwright/test";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { testUtils } from "better-auth/plugins";
import { config } from "dotenv";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "../src/server/db/schema";

config({ path: [".env.local", ".env"], quiet: true });

/**
 * A test-only Better Auth instance sharing the app's database and secret.
 * It creates users and signed session cookies directly, so the app itself
 * needs no sign-in backdoor (production email codes are not wired up yet).
 */
let pool: Pool | undefined;

/** The same database as the app under test (see playwright.config.ts). */
function testPool() {
  pool ??= new Pool({ connectionString: process.env.E2E_DATABASE_URL || process.env.DATABASE_URL, max: 2 });
  return pool;
}

function createTestAuth() {
  const pool = testPool();
  return betterAuth({
    secret: process.env.BETTER_AUTH_SECRET,
    baseURL: process.env.BETTER_AUTH_URL,
    database: drizzleAdapter(drizzle(pool, { schema }), { provider: "pg", schema }),
    user: { additionalFields: { displayName: { type: "string", required: false } } },
    plugins: [testUtils()],
  });
}

let testAuth: ReturnType<typeof createTestAuth> | undefined;

/** A pseudonym that will not collide with earlier runs. */
export const uniquePseudonym = (prefix: string) => `${prefix} ${randomUUID().slice(0, 8)}`;

/** Creates a contributor and signs the browser context in as them. */
export async function signInAs(context: BrowserContext, displayName: string | null) {
  testAuth ??= createTestAuth();
  const { test } = await testAuth.$context;
  const user = test.createUser({
    email: `e2e-${randomUUID()}@example.test`,
    name: "E2E contributor",
    displayName,
  });
  await test.saveUser(user);
  const cookies = await test.getCookies({ userId: user.id, domain: "localhost" });
  await context.addCookies(cookies);
  return user;
}

/** Gives a test account the moderator role, as `pnpm moderator add` would. */
export async function makeModerator(userId: string) {
  await testPool().query('update "user" set is_moderator = true where id = $1', [userId]);
}

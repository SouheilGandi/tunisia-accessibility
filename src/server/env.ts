import "server-only";
import { z } from "zod";

// .env.example lists optional settings with empty values; treat those as unset.
const optional = z
  .string()
  .optional()
  .transform((value) => value || undefined);

const schema = z.object({
  DATABASE_URL: z.string().url(),
  BETTER_AUTH_SECRET: z.string().min(32),
  BETTER_AUTH_URL: z.string().url(),
  GOOGLE_CLIENT_ID: optional,
  GOOGLE_CLIENT_SECRET: optional,
});

export type ServerEnv = z.infer<typeof schema>;

let cached: ServerEnv | undefined;

/**
 * Validates server environment variables on first use rather than at import,
 * so `next build` works without production secrets.
 */
export function serverEnv(): ServerEnv {
  cached ??= schema.parse(process.env);
  return cached;
}

/** Only the database URL, so pages that read data do not need auth secrets. */
export function databaseUrl(): string {
  return z.string().url().parse(process.env.DATABASE_URL);
}

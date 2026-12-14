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

const photoSchema = z.object({
  SUPABASE_URL: z.string().url(),
  SUPABASE_SECRET_KEY: z.string().min(1),
  SUPABASE_PHOTO_BUCKET: z.string().min(1).default("observation-photos"),
});

/** Supabase Storage settings, or null when photos are not configured. */
export function photoStorage(): { url: string; key: string; bucket: string } | null {
  const parsed = photoSchema.safeParse(process.env);
  if (!parsed.success) return null;
  return {
    url: parsed.data.SUPABASE_URL.replace(/\/$/, ""),
    key: parsed.data.SUPABASE_SECRET_KEY,
    bucket: parsed.data.SUPABASE_PHOTO_BUCKET,
  };
}

/** Only the database URL, so pages that read data do not need auth secrets. */
export function databaseUrl(): string {
  return z.string().url().parse(process.env.DATABASE_URL);
}

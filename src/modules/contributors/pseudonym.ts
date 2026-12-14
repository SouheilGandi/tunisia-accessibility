import type { Result } from "@/modules/observations/observation";

/**
 * Contributors appear under a public pseudonym, never their sign-in name
 * or email (ADR 0007). Pseudonyms are unique, ignoring case, so one person
 * cannot pass as another.
 */
export const pseudonymLength = { min: 3, max: 30 } as const;

export type PseudonymError = "tooShort" | "tooLong" | "invalidCharacters" | "looksLikeEmail";

// Letters in any script, digits, spaces, and . _ - '
const allowed = /^[\p{L}\p{M}\p{N} ._'-]+$/u;

export function normalizePseudonym(raw: string): string {
  return raw.normalize("NFC").trim().replace(/\s+/g, " ");
}

export function validatePseudonym(raw: string): Result<string, PseudonymError> {
  const value = normalizePseudonym(raw);
  const length = [...value].length;
  if (length < pseudonymLength.min) return { ok: false, errors: ["tooShort"] };
  if (length > pseudonymLength.max) return { ok: false, errors: ["tooLong"] };
  if (value.includes("@")) return { ok: false, errors: ["looksLikeEmail"] };
  if (!allowed.test(value)) return { ok: false, errors: ["invalidCharacters"] };
  return { ok: true, value };
}

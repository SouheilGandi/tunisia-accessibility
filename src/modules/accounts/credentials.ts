/**
 * Rules for account sign-up and sign-in (ADR 0023). Framework-free.
 */
import { validatePseudonym, type PseudonymError } from "../contributors/pseudonym";
import type { Result } from "../observations/observation";
import { isAvatarId, type AvatarId } from "./avatars";

export const passwordLength = { min: 8, max: 128 } as const;

export type PasswordError = "passwordTooShort" | "passwordTooLong";

export function validatePassword(password: string): Result<string, PasswordError> {
  // Length only: no composition rules, which push people to weaker,
  // predictable passwords. Spaces count, so passphrases work.
  const length = [...password].length;
  if (length < passwordLength.min) return { ok: false, errors: ["passwordTooShort"] };
  if (length > passwordLength.max) return { ok: false, errors: ["passwordTooLong"] };
  return { ok: true, value: password };
}

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function normalizeEmail(raw: string): string | null {
  const email = raw.trim().toLowerCase();
  return email.length <= 254 && emailPattern.test(email) ? email : null;
}

/**
 * Sign-in accepts an email or a pseudonym. Pseudonyms cannot contain "@",
 * so the "@" alone tells them apart.
 */
export type SignInIdentifier = { kind: "email"; email: string } | { kind: "pseudonym"; pseudonym: string };

export function parseIdentifier(raw: string): SignInIdentifier | null {
  if (raw.includes("@")) {
    const email = normalizeEmail(raw);
    return email ? { kind: "email", email } : null;
  }
  const pseudonym = validatePseudonym(raw);
  return pseudonym.ok ? { kind: "pseudonym", pseudonym: pseudonym.value } : null;
}

export type SignUpField = "displayName" | "email" | "password" | "avatar";

export type SignUpError =
  | { field: "displayName"; error: PseudonymError }
  | { field: "email"; error: "invalidEmail" }
  | { field: "password"; error: PasswordError }
  | { field: "avatar"; error: "chooseAvatar" };

export interface ValidSignUp {
  displayName: string;
  email: string;
  password: string;
  avatar: AvatarId;
}

/** Checks every field at once, so the form can list all problems together. */
export function validateSignUp(input: {
  displayName: string;
  email: string;
  password: string;
  avatar: string;
}): Result<ValidSignUp, SignUpError> {
  const errors: SignUpError[] = [];
  const displayName = validatePseudonym(input.displayName);
  if (!displayName.ok) errors.push({ field: "displayName", error: displayName.errors[0] });
  const email = normalizeEmail(input.email);
  if (!email) errors.push({ field: "email", error: "invalidEmail" });
  const password = validatePassword(input.password);
  if (!password.ok) errors.push({ field: "password", error: password.errors[0] });
  if (!isAvatarId(input.avatar)) errors.push({ field: "avatar", error: "chooseAvatar" });
  if (errors.length > 0 || !displayName.ok || !email || !isAvatarId(input.avatar)) {
    return { ok: false, errors };
  }
  return { ok: true, value: { displayName: displayName.value, email, password: input.password, avatar: input.avatar } };
}

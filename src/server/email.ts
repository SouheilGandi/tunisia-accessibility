import "server-only";
import { z } from "zod";

/**
 * Account emails go through Brevo's transactional email API (ADR 0020):
 * free for 300 emails a day with no card, and a single verified sender
 * address is enough, so no domain is needed for the pilot. Since ADR 0023
 * codes are only sent to confirm a new account and to reset a password.
 */
const settings = z.object({
  BREVO_API_KEY: z.string().min(1),
  EMAIL_FROM: z.email(),
  EMAIL_FROM_NAME: z.string().min(1).default("Accessibilité Tunisie"),
  // Only changed by the end-to-end tests, which catch emails locally.
  BREVO_API_URL: z.url().default("https://api.brevo.com"),
});

export function emailConfigured(): boolean {
  return settings.safeParse(process.env).success;
}

/** How long a code stays valid; Better Auth's emailOTP is set to match. */
export const codeLifetimeMinutes = 10;

export type CodePurpose = "verify" | "reset";

interface Message {
  subject: string;
  /** French first, then English: we may not know the reader's language yet. */
  fr: string[];
  en: string[];
}

function codeMessage(purpose: CodePurpose, code: string): Message {
  const expiry = {
    fr: `Il expire dans ${codeLifetimeMinutes} minutes. Si vous n'avez rien demandé, ignorez ce message.`,
    en: `It expires in ${codeLifetimeMinutes} minutes. If you did not ask for it, ignore this message.`,
  };
  return purpose === "verify"
    ? {
        subject: `${code} : confirmez votre adresse / confirm your email`,
        fr: [`Votre code pour confirmer votre compte : ${code}`, expiry.fr],
        en: [`Your code to confirm your account: ${code}`, expiry.en],
      }
    : {
        subject: `${code} : nouveau mot de passe / new password`,
        fr: [`Votre code pour choisir un nouveau mot de passe : ${code}`, expiry.fr],
        en: [`Your code to choose a new password: ${code}`, expiry.en],
      };
}

/** A code to confirm a new account or to reset a password. */
export async function sendAccountCode(email: string, code: string, purpose: CodePurpose): Promise<void> {
  await send(email, codeMessage(purpose, code), code);
}

/**
 * Sent when someone signs up with an address that already has an account.
 * The sign-up form looks the same either way, so it never reveals who has
 * an account; only the owner of the address learns it.
 */
export async function sendAccountExistsNotice(email: string, siteUrl: string): Promise<void> {
  await send(email, {
    subject: "Vous avez déjà un compte / You already have an account",
    fr: [
      "Quelqu'un (peut-être vous) a essayé de créer un compte avec cette adresse, qui en a déjà un.",
      `Connectez-vous ici : ${siteUrl}/fr/sign-in . Mot de passe oublié ? ${siteUrl}/fr/forgot-password`,
      "Si ce n'était pas vous, ignorez ce message : rien n'a changé.",
    ],
    en: [
      "Someone (maybe you) tried to create an account with this address, which already has one.",
      `Sign in here: ${siteUrl}/en/sign-in . Forgot your password? ${siteUrl}/en/forgot-password`,
      "If it was not you, ignore this message: nothing has changed.",
    ],
  });
}

const escapeHtml = (text: string) =>
  text.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

async function send(email: string, message: Message, code?: string): Promise<void> {
  const parsed = settings.safeParse(process.env);
  if (!parsed.success) {
    if (process.env.NODE_ENV !== "production") {
      console.info(`[dev] email to ${email}: ${message.subject}${code ? ` (code ${code})` : ""}`);
      return;
    }
    throw new Error("Email delivery is not configured (BREVO_API_KEY, EMAIL_FROM).");
  }
  const { BREVO_API_KEY, EMAIL_FROM, EMAIL_FROM_NAME, BREVO_API_URL } = parsed.data;

  const text = [...message.fr, "", ...message.en].join("\n");
  const paragraphs = (lines: string[]) => lines.map((line) => `<p>${escapeHtml(line)}</p>`).join("\n");
  const html = `<div lang="fr">${paragraphs(message.fr)}</div>\n<hr>\n<div lang="en">${paragraphs(message.en)}</div>`;

  const response = await fetch(`${BREVO_API_URL}/v3/smtp/email`, {
    method: "POST",
    headers: {
      "api-key": BREVO_API_KEY,
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify({
      sender: { name: EMAIL_FROM_NAME, email: EMAIL_FROM },
      to: [{ email }],
      subject: message.subject,
      textContent: text,
      htmlContent: html,
    }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) {
    throw new Error(`Brevo rejected the email with status ${response.status}.`);
  }
}

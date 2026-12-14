import "server-only";
import { z } from "zod";

/**
 * Sign-in codes are sent through Brevo's transactional email API (ADR 0020):
 * free for 300 emails a day with no card, and a single verified sender
 * address is enough, so no domain is needed for the pilot.
 */
const settings = z.object({
  BREVO_API_KEY: z.string().min(1),
  EMAIL_FROM: z.email(),
  EMAIL_FROM_NAME: z.string().min(1).default("Accessibilité Tunisie"),
});

export function emailConfigured(): boolean {
  return settings.safeParse(process.env).success;
}

/** Codes expire after Better Auth's default of 5 minutes. */
export async function sendSignInCode(email: string, code: string): Promise<void> {
  const parsed = settings.safeParse(process.env);
  if (!parsed.success) {
    if (process.env.NODE_ENV !== "production") {
      console.info(`[dev] sign-in code for ${email}: ${code}`);
      return;
    }
    throw new Error("Email delivery is not configured (BREVO_API_KEY, EMAIL_FROM).");
  }
  const { BREVO_API_KEY, EMAIL_FROM, EMAIL_FROM_NAME } = parsed.data;

  // One bilingual message: the code is requested before we know a language.
  const text = [
    `Votre code de connexion : ${code}`,
    "Il expire dans 5 minutes. Si vous n'avez rien demandé, ignorez ce message.",
    "",
    `Your sign-in code: ${code}`,
    "It expires in 5 minutes. If you did not ask for it, ignore this message.",
  ].join("\n");
  const html = `<p>Votre code de connexion&nbsp;: <strong style="font-size:1.5em;letter-spacing:0.1em">${code}</strong></p>
<p>Il expire dans 5 minutes. Si vous n'avez rien demandé, ignorez ce message.</p>
<hr>
<p lang="en">Your sign-in code: <strong>${code}</strong><br>It expires in 5 minutes. If you did not ask for it, ignore this message.</p>`;

  const response = await fetch("https://api.brevo.com/v3/smtp/email", {
    method: "POST",
    headers: {
      "api-key": BREVO_API_KEY,
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify({
      sender: { name: EMAIL_FROM_NAME, email: EMAIL_FROM },
      to: [{ email }],
      subject: `${code} : votre code de connexion / your sign-in code`,
      textContent: text,
      htmlContent: html,
    }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) {
    throw new Error(`Brevo rejected the email with status ${response.status}.`);
  }
}

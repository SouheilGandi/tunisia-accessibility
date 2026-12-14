import { expect } from "@playwright/test";

// The email catcher started by playwright.config.ts.
const catcher = "http://localhost:3101";

export interface CaughtEmail {
  to: string;
  subject: string;
  text: string;
}

/** Waits for the next email to `to` beyond the `seen` already read. */
export async function nextEmail(to: string, seen = 0): Promise<CaughtEmail> {
  let emails: CaughtEmail[] = [];
  await expect
    .poll(
      async () => {
        const response = await fetch(`${catcher}/emails?to=${encodeURIComponent(to)}`);
        emails = (await response.json()) as CaughtEmail[];
        return emails.length;
      },
      { message: `an email to ${to}`, timeout: 10_000 },
    )
    .toBeGreaterThan(seen);
  return emails[seen];
}

export async function emailCount(to: string): Promise<number> {
  const response = await fetch(`${catcher}/emails?to=${encodeURIComponent(to)}`);
  return ((await response.json()) as CaughtEmail[]).length;
}

/** The 6-digit code in a code email's subject. */
export function codeIn(email: CaughtEmail): string {
  const code = email.subject.match(/\b\d{6}\b/)?.[0];
  if (!code) throw new Error(`No code in "${email.subject}"`);
  return code;
}

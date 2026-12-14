export const locales = ["fr", "en"] as const;
export type Locale = (typeof locales)[number];
export const defaultLocale: Locale = "fr";

export function isLocale(value: string): value is Locale {
  return (locales as readonly string[]).includes(value);
}

/**
 * Picks the best supported locale from an Accept-Language header.
 * French is the default for the Greater Tunis pilot.
 */
export function pickLocale(acceptLanguage: string | null | undefined): Locale {
  if (!acceptLanguage) return defaultLocale;
  const ranked = acceptLanguage
    .split(",")
    .map((part) => {
      const [tag, ...params] = part.trim().split(";");
      const q = params.find((p) => p.trim().startsWith("q="));
      return { tag: tag.toLowerCase(), q: q ? Number(q.trim().slice(2)) : 1 };
    })
    .filter((entry) => entry.tag && !Number.isNaN(entry.q))
    .sort((a, b) => b.q - a.q);
  for (const { tag } of ranked) {
    const base = tag.split("-")[0];
    if (isLocale(base)) return base;
  }
  return defaultLocale;
}

/**
 * A same-site path to return to after sign-in, or the locale home. Rejects
 * other origins ("//evil.example", "/\evil") and paths outside the locale.
 */
export function safeReturnPath(locale: Locale, raw: unknown): string {
  const home = `/${locale}`;
  if (typeof raw !== "string") return home;
  const ok =
    (raw === home || raw.startsWith(`${home}/`) || raw.startsWith(`${home}?`)) &&
    !/[\\\s]/.test(raw) &&
    !raw.includes("//");
  return ok ? raw : home;
}

import type { Locale } from "./config";

/** Replaces {name} placeholders in a dictionary string. */
export function format(template: string, values: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (match, key: string) =>
    key in values ? String(values[key]) : match,
  );
}

/** Picks the "one" or "other" form for a count and fills in {count}. */
export function plural(
  locale: Locale,
  forms: { one: string; other: string },
  count: number,
  values: Record<string, string | number> = {},
): string {
  const form = new Intl.PluralRules(locale).select(count) === "one" ? forms.one : forms.other;
  return format(form, { count, ...values });
}

/** Formats a calendar date such as "2026-12-14" without time zone drift. */
export function formatDate(locale: Locale, date: string): string {
  return new Intl.DateTimeFormat(locale === "fr" ? "fr-TN" : "en-GB", {
    dateStyle: "long",
    timeZone: "UTC",
  }).format(new Date(`${date}T00:00:00Z`));
}

/** Joins items as "a, b and c" in the locale. */
export function formatList(locale: Locale, items: string[]): string {
  return new Intl.ListFormat(locale, { type: "conjunction" }).format(items);
}

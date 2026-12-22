import { NotFoundView } from "@/components/not-found-view";
import { locales } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionaries";

/**
 * Shown for a missing or hidden place, among others. Place pages hide the
 * tab bar, so this page offers its own way on. A not-found page receives no
 * params: both languages' strings are passed and the browser picks one.
 */
export default async function NotFound() {
  const strings = Object.fromEntries(
    await Promise.all(locales.map(async (lang) => [lang, (await getDictionary(lang)).notFound] as const)),
  );
  return <NotFoundView strings={strings} />;
}

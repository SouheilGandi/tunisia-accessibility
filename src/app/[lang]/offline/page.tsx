import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { isLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionaries";

export async function generateMetadata({ params }: PageProps<"/[lang]/offline">): Promise<Metadata> {
  const { lang } = await params;
  if (!isLocale(lang)) return {};
  const dict = await getDictionary(lang);
  return { title: dict.offline.title, robots: { index: false } };
}

/**
 * Shown by the service worker (public/sw.js) when a page cannot be loaded.
 * It keeps a copy of this page and fills the list with the saved places.
 */
export default async function OfflinePage({ params }: PageProps<"/[lang]/offline">) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const { offline } = await getDictionary(lang);
  return (
    <main id="main" className="mx-auto w-full max-w-xl flex-1 px-5 pt-4">
      <h1 className="text-title-l font-semibold">{offline.title}</h1>
      <p className="mt-2 text-body-m text-muted">{offline.intro}</p>
      <h2 className="mt-6 text-title-m font-semibold">{offline.savedHeading}</h2>
      <ul
        data-saved-places
        className="peer mt-1 empty:hidden [&_a]:flex [&_a]:min-h-12 [&_a]:items-center [&_a]:py-3 [&_a]:text-title-s [&_a]:font-semibold [&_li]:border-b [&_li]:border-line"
      />
      <p className="mt-2 text-body-m peer-not-empty:hidden">{offline.none}</p>
    </main>
  );
}

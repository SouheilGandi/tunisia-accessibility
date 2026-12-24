import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { isLocale } from "@/i18n/config";
import { format, formatDate, getDictionary } from "@/i18n/dictionaries";

/** Change this with the text, and keep the text true to what the code does (ADR 0032). */
const updatedOn = "2026-12-24";
const issuesUrl = "https://github.com/SouheilGandi/tunisia-accessibility/issues";

export async function generateMetadata({ params }: PageProps<"/[lang]/privacy">): Promise<Metadata> {
  const { lang } = await params;
  if (!isLocale(lang)) return {};
  const dict = await getDictionary(lang);
  return { title: dict.privacy.title };
}

export default async function PrivacyPage({ params }: PageProps<"/[lang]/privacy">) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const { privacy } = await getDictionary(lang);
  return (
    <main id="main" className="mx-auto w-full max-w-xl flex-1 px-5 pt-4 pb-8">
      <h1 className="text-title-l font-semibold">{privacy.title}</h1>
      <p className="mt-2">{privacy.intro}</p>
      {Object.entries(privacy.sections).map(([key, { heading, body }]) => (
        <section key={key} aria-labelledby={`privacy-${key}`} className="mt-6">
          <h2 id={`privacy-${key}`} className="text-title-s font-semibold">
            {heading}
          </h2>
          <p className="mt-1 whitespace-pre-line text-body-m text-ink-soft">{body}</p>
        </section>
      ))}
      <p className="mt-2">
        <a href={issuesUrl} rel="noopener" className="tap-target link">
          {privacy.contactLink}
        </a>
      </p>
      <p className="mt-4 text-caption text-muted">
        {format(privacy.updated, { date: formatDate(lang, updatedOn) })}
      </p>
    </main>
  );
}

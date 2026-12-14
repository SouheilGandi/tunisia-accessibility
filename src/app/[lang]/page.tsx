import { io } from "next/cache";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { FeedList, feedLabels } from "@/components/feed-item";
import { NearMeFeed } from "@/components/near-me-feed";
import { isLocale, type Locale } from "@/i18n/config";
import { getDictionary, type Dictionary } from "@/i18n/dictionaries";
import { feedMaxShown, feedPageSize, parseShown, toFeedEntry } from "@/modules/feed/feed";
import { latestObservations } from "@/server/observations/queries";

export default async function HomePage({ params, searchParams }: PageProps<"/[lang]">) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const dict = await getDictionary(lang);

  return (
    <main id="main" className="mx-auto w-full max-w-3xl flex-1 px-4 py-6">
      <h1 className="text-2xl font-bold">{dict.home.heading}</h1>
      <p className="mt-3 text-lg leading-relaxed">{dict.home.intro}</p>
      <section aria-labelledby="feed-heading" className="mt-8">
        <h2 id="feed-heading" className="text-xl font-semibold">
          {dict.nav.feed}
        </h2>
        <p className="mt-1 opacity-80">{dict.feed.newestFirst}</p>
        <Suspense fallback={<p className="mt-4">{dict.feed.loading}</p>}>
          <Feed lang={lang} dict={dict} searchParams={searchParams} />
        </Suspense>
      </section>
    </main>
  );
}

async function Feed({
  lang,
  dict,
  searchParams,
}: {
  lang: Locale;
  dict: Dictionary;
  searchParams: PageProps<"/[lang]">["searchParams"];
}) {
  const shown = parseShown((await searchParams).shown);
  const rows = await latestObservations(shown);
  // Staleness depends on today, so it is worked out per request.
  await io();
  const now = new Date();
  const entries = rows.slice(0, shown).map((row) => toFeedEntry(row, now));
  // One extra row is fetched: if it is there, "Show more" starts with it.
  const next = rows[shown];
  const labels = feedLabels(dict);

  return (
    <NearMeFeed lang={lang} labels={labels}>
      {entries.length === 0 ? (
        <p className="mt-4">{dict.feed.empty}</p>
      ) : (
        <>
          <FeedList lang={lang} labels={labels} entries={entries} />
          {next && shown < feedMaxShown && (
            <p className="mt-4">
              {/* A plain link, so it works without JavaScript; the anchor lands on the first new item. */}
              <Link href={`/${lang}?shown=${shown + feedPageSize}#feed-${next.id}`} className="tap-target underline">
                {dict.feed.showMore}
              </Link>
            </p>
          )}
          {next && shown >= feedMaxShown && (
            <p className="mt-4">
              {dict.feed.limitReached}{" "}
              <Link href={`/${lang}/search`} className="tap-target underline">
                {dict.nav.search}
              </Link>
              {" · "}
              <Link href={`/${lang}/map`} className="tap-target underline">
                {dict.nav.map}
              </Link>
            </p>
          )}
        </>
      )}
    </NearMeFeed>
  );
}

import { MapPin } from "lucide-react";
import { io } from "next/cache";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { FeedList, feedLabels } from "@/components/feed-item";
import { NearMeFeed } from "@/components/near-me-feed";
import { SearchField } from "@/components/search-field";
import { isLocale, type Locale } from "@/i18n/config";
import { getDictionary, type Dictionary } from "@/i18n/dictionaries";
import { feedMaxShown, feedPageSize, parseShown, toFeedEntry } from "@/modules/feed/feed";
import { latestObservations } from "@/server/observations/queries";

export default async function HomePage({ params, searchParams }: PageProps<"/[lang]">) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const dict = await getDictionary(lang);

  return (
    <main id="main" className="mx-auto w-full max-w-xl flex-1">
      <header className="space-y-4 px-5 pt-4 pb-4">
        <div className="flex items-center justify-between gap-3">
          <h1 className="text-display font-bold">{dict.nav.feed}</h1>
          <p className="flex items-center gap-1.5 text-body-m font-semibold text-pine">
            <MapPin size={18} strokeWidth={2.25} aria-hidden="true" />
            {dict.nav.area}
          </p>
        </div>
        <SearchField
          action={`/${lang}/search`}
          id="feed-search"
          label={dict.feed.searchLabel}
          placeholder={dict.feed.searchPlaceholder}
        />
      </header>
      <Suspense fallback={<p className="px-5">{dict.feed.loading}</p>}>
        <Feed lang={lang} dict={dict} searchParams={searchParams} />
      </Suspense>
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
        <p className="px-5">{dict.feed.empty}</p>
      ) : (
        <>
          <FeedList lang={lang} labels={labels} entries={entries} />
          {next && shown < feedMaxShown && (
            <p className="band px-5 py-5">
              {/* A plain link, so it works without JavaScript; the anchor lands on the first new item. */}
              <Link href={`/${lang}?shown=${shown + feedPageSize}#feed-${next.id}`} className="btn btn-secondary w-full">
                {dict.feed.showMore}
              </Link>
            </p>
          )}
          {next && shown >= feedMaxShown && (
            <p className="band px-5 py-5">
              {dict.feed.limitReached}{" "}
              <Link href={`/${lang}/search`} className="tap-target link">
                {dict.nav.search}
              </Link>
              {" · "}
              <Link href={`/${lang}/map`} className="tap-target link">
                {dict.nav.map}
              </Link>
            </p>
          )}
        </>
      )}
    </NearMeFeed>
  );
}

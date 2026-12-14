import Link from "next/link";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries";
import { format, formatDate } from "@/i18n/format";
import type { FeedEntry } from "@/modules/feed/feed";
import type { PlaceCategory } from "@/modules/places/categories";
import { Avatar } from "./avatar";
import { PhotoView } from "./photo-view";
import { photoUrl } from "./photo-url";

/** The dictionary parts a feed item needs; small enough to send to the browser. */
export type FeedLabels = Pick<Dictionary, "feed" | "features" | "answers" | "categories">;

export const feedLabels = (dict: Dictionary): FeedLabels => ({
  feed: dict.feed,
  features: dict.features,
  answers: dict.answers,
  categories: dict.categories,
});

/**
 * Used by the server-rendered feed and by "near me" in the browser, so it
 * holds no state and reads nothing but its props.
 */
export function FeedList({
  lang,
  labels,
  entries,
}: {
  lang: Locale;
  labels: FeedLabels;
  entries: FeedEntry[];
}) {
  return (
    <ol className="mt-4 space-y-4">
      {entries.map((entry) => (
        <li key={entry.id}>
          <FeedItem lang={lang} labels={labels} entry={entry} />
        </li>
      ))}
    </ol>
  );
}

function FeedItem({ lang, labels, entry }: { lang: Locale; labels: FeedLabels; entry: FeedEntry }) {
  const { feed } = labels;
  const placeUrl = `/${lang}/places/${entry.placeId}`;
  const author = entry.authorName ?? feed.formerContributor;
  const visited = formatDate(lang, entry.observedOn);
  const category = labels.categories[entry.placeCategory as PlaceCategory] ?? entry.placeCategory;
  const headingId = `feed-${entry.id}-heading`;

  return (
    <article
      id={`feed-${entry.id}`}
      aria-labelledby={headingId}
      // Focusable by script only, so "Show more" can move focus to new items.
      tabIndex={-1}
      className="scroll-mt-4 rounded border border-black/20 p-4 dark:border-white/25"
    >
      <h3 id={headingId} className="text-lg font-semibold">
        <Link href={placeUrl} className="underline">
          {entry.placeName}
        </Link>
      </h3>
      <p className="text-sm opacity-80">
        {category}
        {entry.placeAddress ? ` · ${entry.placeAddress}` : ""}
      </p>
      <p className="mt-1 flex items-center gap-2">
        {entry.authorAvatar && <Avatar id={entry.authorAvatar} />}
        {format(feed.visitedBy, { date: visited, name: author })}
      </p>
      {entry.answers.length > 0 && (
        <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
          {entry.answers.map(({ feature, answer, stale }) => (
            <div key={feature} className="contents">
              <dt>{labels.features[feature].label}</dt>
              <dd className="font-medium">
                {labels.answers[answer]}
                {stale && (
                  <span className="ms-2 inline-block rounded border border-current px-1.5 text-sm font-medium">
                    {feed.stale}
                  </span>
                )}
              </dd>
            </div>
          ))}
        </dl>
      )}
      {entry.note && (
        <p className="mt-2 whitespace-pre-line">
          {entry.note.text}
          {entry.note.truncated && (
            <>
              {" "}
              <Link href={`${placeUrl}#observation-${entry.id}`} className="tap-target underline">
                {feed.readMore}
              </Link>
            </>
          )}
        </p>
      )}
      {entry.photo && (
        <PhotoView
          src={photoUrl(entry.photo.id)}
          alt={entry.photo.alt ?? format(feed.photoAltFallback, { name: author, date: visited })}
          size={entry.photo.size}
          showLabel={feed.showPhoto}
        />
      )}
      {entry.latestConfirmedOn && (
        <p className="mt-3 text-sm">
          {format(feed.confirmedOn, { date: formatDate(lang, entry.latestConfirmedOn) })}
        </p>
      )}
    </article>
  );
}

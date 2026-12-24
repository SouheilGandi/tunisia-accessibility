import { CheckCheck, Clock, UserRound } from "lucide-react";
import { ReportLink } from "./report-link";
import Link from "next/link";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries";
import { format, formatDate, plural } from "@/i18n/format";
import type { FeedEntry } from "@/modules/feed/feed";
import type { PlaceCategory } from "@/modules/places/categories";
import { AccessStrip, accessLabels, type AccessLabels } from "./access-strip";
import { Avatar } from "./avatar";
import { EntranceLine } from "./entrance-line";
import { PhotoView } from "./photo-view";
import { photoUrl } from "./photo-url";

/** The dictionary parts a feed item needs; small enough to send to the browser. */
export type FeedLabels = Pick<Dictionary, "feed" | "categories"> & AccessLabels;

export const feedLabels = (dict: Dictionary): FeedLabels => ({
  feed: dict.feed,
  categories: dict.categories,
  ...accessLabels(dict),
});

/**
 * Used by the server-rendered feed and by "near me" in the browser, so it
 * holds no state and reads nothing but its props. Items are separated by
 * mist bands rather than borders or shadows, as in the design.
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
    <ol>
      {entries.map((entry) => (
        <li key={entry.id} className="band first:border-t-0">
          <FeedItem lang={lang} labels={labels} entry={entry} />
        </li>
      ))}
    </ol>
  );
}

function FeedItem({ lang, labels, entry }: { lang: Locale; labels: FeedLabels; entry: FeedEntry }) {
  const { feed } = labels;
  const placeUrl = `/${lang}/places/${entry.placeId}`;
  const observationUrl = `${placeUrl}#observation-${entry.id}`;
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
      className="scroll-mt-4 space-y-3.5 px-5 pt-4.5 pb-5"
    >
      <div className="flex items-center gap-3">
        {entry.authorAvatar ? (
          <Avatar id={entry.authorAvatar} size={40} />
        ) : (
          <span aria-hidden="true" className="flex size-10 shrink-0 items-center justify-center rounded-full bg-mist text-muted">
            <UserRound size={20} />
          </span>
        )}
        <p className="min-w-0 flex-1">
          <span className="block text-body-m font-semibold">{author}</span>
          <span className="block text-caption text-muted">{format(feed.visitedOn, { date: visited })}</span>
        </p>
        <ReportLink href={`/${lang}/report?observation=${entry.id}`} label={feed.report} />
      </div>

      <div>
        <h2 id={headingId} className="text-title-m font-semibold">
          <Link href={placeUrl}>{entry.placeName}</Link>
        </h2>
        <p className="text-body-m text-muted">{entry.placeAddress ?? category}</p>
      </div>

      {entry.stale && <StaleLabel text={feed.staleLabel} />}

      <AccessStrip
        items={entry.answers.map(({ feature, answer }) => ({ feature, state: answer }))}
        labels={labels}
        label={labels.access.observationLabel}
      />
      <EntranceLine lang={lang} labels={labels} entrance={entry.entrance} />

      {entry.photo && (
        <PhotoView
          src={photoUrl(entry.photo.id)}
          alt={entry.photo.alt ?? format(feed.photoAltFallback, { name: author, date: visited })}
          size={entry.photo.size}
          showLabel={feed.showPhoto}
        />
      )}

      {entry.note && (
        <p className="whitespace-pre-line">
          {entry.note.text}
          {entry.note.truncated && (
            <>
              {" "}
              <Link href={observationUrl} className="link">
                {feed.readMore}
              </Link>
            </>
          )}
        </p>
      )}

      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        {/* The confirm form, with its own date, is on the place page. */}
        <Link href={observationUrl} className="btn btn-secondary btn-small">
          <CheckCheck size={20} strokeWidth={2} aria-hidden="true" />
          {feed.confirmAction}
        </Link>
        {/* Moves under the button when large text leaves it too little room. */}
        <p className="min-w-0 flex-[1_1_8rem] text-caption text-muted">
          {entry.latestConfirmedOn
            ? plural(lang, feed.confirmedBy, entry.confirmationCount, {
                date: formatDate(lang, entry.latestConfirmedOn),
              })
            : feed.notConfirmed}
        </p>
      </div>
    </article>
  );
}

/** Saffron, never hidden: an old observation stays visible with this label. */
export function StaleLabel({ text }: { text: string }) {
  return (
    <p className="inline-flex items-center gap-2 rounded bg-saffron px-2.5 py-1.5 text-caption font-semibold text-on-status">
      <Clock size={16} strokeWidth={2.25} aria-hidden="true" />
      {text}
    </p>
  );
}

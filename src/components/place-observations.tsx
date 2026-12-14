import { io } from "next/cache";
import Link from "next/link";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries";
import { format, formatDate, formatList, plural } from "@/i18n/format";
import { confirmObservation } from "@/app/[lang]/places/[id]/actions";
import { accessibilityFeatures } from "@/modules/observations/features";
import { todayInTunis } from "@/modules/observations/dates";
import { checkedFeatures } from "@/modules/observations/observation";
import { isObservationStale, summarizeFeatures, type ObservationFacts } from "@/modules/observations/summary";
import { observationsForPlace, type PlaceObservation } from "@/server/observations/queries";
import { photoUrl } from "@/server/photos";
import { getViewer, type Viewer } from "@/server/session";
import { avatarFor } from "@/modules/accounts/avatars";
import { Avatar } from "./avatar";
import { ConfirmForm } from "./confirm-form";
import { PhotoView } from "./photo-view";

const facts = (o: PlaceObservation): ObservationFacts => ({
  id: o.id,
  observedOn: o.observedOn,
  answers: o.answers,
  confirmedOn: o.confirmations.map((c) => c.confirmedOn),
});

/**
 * Reads the session (for confirm controls) and the clock (for staleness),
 * so it renders per request behind a <Suspense> boundary.
 */
export async function PlaceObservations({
  lang,
  dict,
  placeId,
}: {
  lang: Locale;
  dict: Dictionary;
  placeId: string;
}) {
  const viewer = await getViewer();
  const observations = await observationsForPlace(placeId);
  // Staleness depends on today, so it is computed per request.
  await io();
  const now = new Date();

  if (observations.length === 0) {
    return <p className="mt-2">{dict.place.noObservations}</p>;
  }

  const summary = summarizeFeatures(observations.map(facts), now);
  return (
    <>
      <p className="mt-1 opacity-80">{dict.place.summaryIntro}</p>
      <h3 className="mt-4 text-lg font-semibold">{dict.place.summaryHeading}</h3>
      <ul className="mt-2 divide-y divide-black/10 dark:divide-white/15">
        {summary.map(({ feature, reports, conflicting }) => (
          <li key={feature} className="py-2">
            <span className="font-semibold">{dict.features[feature].label}</span>
            {reports.length === 0 ? (
              <span className="block">{dict.place.unknown}</span>
            ) : (
              <>
                {conflicting && <span className="block font-medium">⚠ {dict.place.conflicting}</span>}
                <ul className="mt-1">
                  {reports.map((report) => (
                    <li key={report.observationId}>
                      <a href={`#observation-${report.observationId}`} className="underline">
                        {dict.answers[report.answer]}
                      </a>
                      {", "}
                      {format(dict.place.seenOn, { date: formatDate(lang, report.lastSeenOn) })}
                      {report.stale && <StaleLabel text={dict.place.stale} />}
                    </li>
                  ))}
                </ul>
              </>
            )}
          </li>
        ))}
      </ul>

      <h3 className="mt-6 text-lg font-semibold">{dict.place.observationsHeading}</h3>
      <ol className="mt-2 space-y-4">
        {observations.map((observation) => (
          <li key={observation.id}>
            <ObservationCard
              lang={lang}
              dict={dict}
              placeId={placeId}
              observation={observation}
              viewer={viewer}
              now={now}
            />
          </li>
        ))}
      </ol>
    </>
  );
}

function ObservationCard({
  lang,
  dict,
  placeId,
  observation,
  viewer,
  now,
}: {
  lang: Locale;
  dict: Dictionary;
  placeId: string;
  observation: PlaceObservation;
  viewer: Viewer | null;
  now: Date;
}) {
  const author = observation.authorName ?? dict.place.formerContributor;
  const visited = formatDate(lang, observation.observedOn);
  const checked = checkedFeatures(observation.answers);
  const notChecked = accessibilityFeatures.filter((f) => !checked.includes(f));
  const latestConfirmation = observation.confirmations[0]?.confirmedOn;
  const isAuthor = viewer?.id === observation.authorId;
  const hasConfirmed = observation.confirmations.some((c) => c.userId === viewer?.id);
  const headingId = `observation-${observation.id}-heading`;

  return (
    <article
      id={`observation-${observation.id}`}
      aria-labelledby={headingId}
      className="scroll-mt-4 rounded border border-black/20 p-4 dark:border-white/25"
    >
      <h4 id={headingId} className="font-semibold">
        {format(dict.place.visitedOn, { date: visited })}{" "}
        <span className="font-normal">
          {observation.authorId && (
            <>
              <Avatar id={avatarFor(observation.authorAvatar, observation.authorId)} />{" "}
            </>
          )}
          {format(dict.place.postedBy, { name: author })}
        </span>
      </h4>
      <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
        {checked.map((feature) => (
          <div key={feature} className="contents">
            <dt>{dict.features[feature].label}</dt>
            <dd className="font-medium">
              {dict.answers[observation.answers[feature]]}
              {isObservationStale(feature, facts(observation), now) && (
                <StaleLabel text={dict.place.stale} />
              )}
            </dd>
          </div>
        ))}
      </dl>
      {notChecked.length > 0 && (
        <p className="mt-2 text-sm opacity-80">
          {format(dict.place.notCheckedList, {
            features: formatList(lang, notChecked.map((f) => dict.features[f].label)),
          })}
        </p>
      )}
      {observation.note && <p className="mt-2 whitespace-pre-line">{observation.note}</p>}
      {observation.photoId && (
        <PhotoView
          src={photoUrl(observation.photoId)}
          alt={observation.photoAlt ?? format(dict.place.photoAltFallback, { name: author, date: visited })}
          size={observation.photoSize}
          showLabel={dict.place.showPhoto}
        />
      )}
      <p className="mt-3 text-sm">
        {latestConfirmation
          ? plural(lang, dict.place.confirmedBy, observation.confirmations.length, {
              date: formatDate(lang, latestConfirmation),
            })
          : dict.place.notConfirmed}
      </p>
      {!viewer && (
        <Link
          href={`/${lang}/sign-in?next=${encodeURIComponent(`/${lang}/places/${placeId}#observation-${observation.id}`)}`}
          className="tap-target underline"
        >
          {dict.place.signInToConfirm}
        </Link>
      )}
      {viewer && isAuthor && <p className="mt-2 text-sm">{dict.place.yours}</p>}
      {viewer && !isAuthor && hasConfirmed && (
        <p role="status" className="mt-2 text-sm font-medium">
          {dict.place.youConfirmed}
        </p>
      )}
      {viewer && !isAuthor && !hasConfirmed && (
        <ConfirmForm
          action={confirmObservation.bind(null, lang, placeId, observation.id)}
          dict={dict.confirm}
          observedOn={observation.observedOn}
          today={todayInTunis(now)}
        />
      )}
    </article>
  );
}

function StaleLabel({ text }: { text: string }) {
  return (
    <span className="ms-2 inline-block rounded border border-current px-1.5 text-sm font-medium">
      {text}
    </span>
  );
}

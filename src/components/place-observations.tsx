import { UserRound } from "lucide-react";
import { io } from "next/cache";
import Link from "next/link";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries";
import { format, formatDate, formatList, plural } from "@/i18n/format";
import { confirmObservation } from "@/app/[lang]/places/[id]/actions";
import { accessibilityFeatures } from "@/modules/observations/features";
import { todayInTunis } from "@/modules/observations/dates";
import type { EntranceDetails } from "@/modules/observations/entrance";
import {
  answerCounts,
  featureState,
  isObservationStale,
  summarizeFeatures,
  type FeatureSummary,
  type ObservationFacts,
} from "@/modules/observations/summary";
import { observationsForPlace, type PlaceObservation } from "@/server/observations/queries";
import { photoUrl } from "@/server/photos";
import { getViewer, type Viewer } from "@/server/session";
import { avatarFor } from "@/modules/accounts/avatars";
import { AccessBox, AccessStrip, accessLabels } from "./access-strip";
import { Avatar } from "./avatar";
import { ConfirmForm } from "./confirm-form";
import { EntranceLine } from "./entrance-line";
import { StaleLabel } from "./feed-item";
import { PhotoView } from "./photo-view";
import { ReportLink } from "./report-link";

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
  const labels = accessLabels(dict);

  if (observations.length === 0) {
    return (
      <section aria-labelledby="summary-heading" className="bg-mint-soft px-5 py-5">
        <h2 id="summary-heading" className="text-title-s font-semibold">
          {dict.place.noObservations}
        </h2>
        <div className="mt-3.5">
          <AccessStrip
            items={accessibilityFeatures.map((feature) => ({ feature, state: "unknown" }))}
            labels={labels}
            label={dict.access.summaryLabel}
          />
        </div>
      </section>
    );
  }

  const summary = summarizeFeatures(observations.map(facts), now);
  // Most recent visit first.
  const latest = observations[0];
  return (
    <>
      <section aria-labelledby="summary-heading" className="bg-mint-soft px-5 py-5">
        <h2 id="summary-heading" className="text-title-s font-semibold">
          {plural(lang, dict.place.summaryTitle, observations.length)}
        </h2>
        <div className="mt-3.5">
          <AccessStrip
            items={summary.map((item) => ({ feature: item.feature, state: featureState(item) }))}
            labels={labels}
            label={dict.access.summaryLabel}
          />
        </div>
        <p className="mt-3.5 text-caption text-ink-soft">
          {format(dict.place.latest, {
            date: formatDate(lang, latest.observedOn),
            name: latest.authorName ?? dict.place.formerContributor,
          })}
        </p>
      </section>

      <section aria-labelledby="details-heading" className="px-5">
        <h2 id="details-heading" className="sr-only">
          {dict.place.detailsHeading}
        </h2>
        <ul>
          {summary.map((item) => (
            <FeatureDetail
              key={item.feature}
              lang={lang}
              dict={dict}
              placeId={placeId}
              item={item}
              entrance={
                item.feature === "stepFreeEntrance"
                  ? observations.find((o) => o.id === item.reports[0]?.observationId)?.entrance
                  : undefined
              }
            />
          ))}
        </ul>
      </section>

      <section aria-labelledby="observations-heading" className="band mt-6">
        <h2 id="observations-heading" className="px-5 pt-5 text-title-m font-semibold">
          {dict.place.observationsHeading}
        </h2>
        <ol>
          {observations.map((observation) => (
            <li key={observation.id} className="band first:border-t-0">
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
      </section>
    </>
  );
}

/** One checklist item for the place: its state, the latest answer and the counts. */
function FeatureDetail({
  lang,
  dict,
  placeId,
  item,
  entrance,
}: {
  lang: Locale;
  dict: Dictionary;
  placeId: string;
  item: FeatureSummary;
  /** For the entrance: what the latest report says about steps and ramp. */
  entrance?: EntranceDetails;
}) {
  const state = featureState(item);
  const newest = item.reports[0];
  const counts = answerCounts(item.reports).map(({ answer, count }) =>
    plural(lang, dict.place.says[answer], count),
  );
  return (
    <li className="flex gap-3.5 border-b border-line py-3.5">
      <AccessBox state={state} className="mt-0.5 size-9 rounded-md" glyphSize={20} />
      <div className="min-w-0 space-y-0.5">
        <h3 className="text-title-s font-semibold">{dict.features[item.feature].label}</h3>
        {state === "unknown" ? (
          <>
            <p className="text-body-m">{dict.place.unknown}</p>
            <p className="text-caption">
              <Link href={`/${lang}/places/${placeId}/observe`} className="link">
                {dict.place.addThisItem}
              </Link>
            </p>
          </>
        ) : (
          <>
            <p className="text-body-m">
              {state === "mixed"
                ? dict.place.conflicting
                : format(dict.place.latestAnswer, {
                    answer: dict.answers[newest.answer],
                    date: formatDate(lang, newest.lastSeenOn),
                  })}
            </p>
            {/* When reports disagree, each one's details are on its own card. */}
            {entrance && state !== "mixed" && <EntranceLine lang={lang} labels={dict} entrance={entrance} />}
            <p className="text-caption text-muted">{formatList(lang, counts)}</p>
            {newest.stale && (
              <div className="pt-1.5">
                <StaleLabel text={dict.feed.staleLabel} />
              </div>
            )}
          </>
        )}
      </div>
    </li>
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
  const latestConfirmation = observation.confirmations[0]?.confirmedOn;
  const isAuthor = viewer?.id === observation.authorId;
  const hasConfirmed = observation.confirmations.some((c) => c.userId === viewer?.id);
  const headingId = `observation-${observation.id}-heading`;

  return (
    <article
      id={`observation-${observation.id}`}
      aria-labelledby={headingId}
      className="scroll-mt-4 space-y-3.5 px-5 pt-4.5 pb-5"
    >
      <div className="flex items-center gap-3">
        {observation.authorId ? (
          <Avatar id={avatarFor(observation.authorAvatar, observation.authorId)} size={40} />
        ) : (
          <span aria-hidden="true" className="flex size-10 shrink-0 items-center justify-center rounded-full bg-mist text-muted">
            <UserRound size={20} />
          </span>
        )}
        <h3 id={headingId} className="min-w-0 flex-1 font-body">
          <span className="block text-body-m font-semibold">{author}</span>
          <span className="block text-caption font-normal text-muted">
            {format(dict.place.visitedOn, { date: visited })}
          </span>
        </h3>
        <ReportLink href={`/${lang}/report?observation=${observation.id}`} label={dict.feed.report} />
      </div>

      {isObservationStale(facts(observation), now) && <StaleLabel text={dict.feed.staleLabel} />}

      <AccessStrip
        items={accessibilityFeatures.map((feature) => ({ feature, state: observation.answers[feature] }))}
        labels={accessLabels(dict)}
        label={dict.access.observationLabel}
      />
      <EntranceLine lang={lang} labels={dict} entrance={observation.entrance} />

      {observation.photoId && (
        <PhotoView
          src={photoUrl(observation.photoId)}
          alt={observation.photoAlt ?? format(dict.place.photoAltFallback, { name: author, date: visited })}
          size={observation.photoSize}
          showLabel={dict.place.showPhoto}
        />
      )}
      {observation.note && <p className="whitespace-pre-line">{observation.note}</p>}

      <p className="text-caption text-muted">
        {latestConfirmation
          ? plural(lang, dict.place.confirmedBy, observation.confirmations.length, {
              date: formatDate(lang, latestConfirmation),
            })
          : dict.place.notConfirmed}
      </p>
      {!viewer && (
        <Link
          href={`/${lang}/sign-in?next=${encodeURIComponent(`/${lang}/places/${placeId}#observation-${observation.id}`)}`}
          className="btn btn-secondary btn-small"
        >
          {dict.place.signInToConfirm}
        </Link>
      )}
      {viewer && isAuthor && (
        <p className="text-body-m">
          {dict.place.yours}{" "}
          <Link href={`/${lang}/profile/observations#own-${observation.id}`} prefetch={false} className="tap-target link">
            {dict.place.manageYours}
          </Link>
        </p>
      )}
      {viewer && !isAuthor && hasConfirmed && (
        <p role="status" className="text-body-m font-semibold">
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

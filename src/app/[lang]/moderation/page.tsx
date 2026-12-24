import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { AccessStrip, accessLabels } from "@/components/access-strip";
import { EntranceLine } from "@/components/entrance-line";
import { PhotoView } from "@/components/photo-view";
import { photoUrl } from "@/components/photo-url";
import { isLocale, type Locale } from "@/i18n/config";
import { format, formatDate, getDictionary, plural, type Dictionary } from "@/i18n/dictionaries";
import { groupReports, type ReportGroup, type ReportTarget } from "@/modules/moderation/reports";
import { todayInTunis } from "@/modules/observations/dates";
import { accessibilityFeatures } from "@/modules/observations/features";
import { db } from "@/server/db/client";
import { readModerator } from "@/server/moderation/access";
import * as repo from "@/server/moderation/repository";
import { hideObservation, hidePlace, keepObservation, keepPlace, removePhoto } from "./actions";

export async function generateMetadata({ params }: PageProps<"/[lang]/moderation">): Promise<Metadata> {
  const { lang } = await params;
  if (!isLocale(lang)) return {};
  const dict = await getDictionary(lang);
  return { title: dict.moderation.title, robots: { index: false } };
}

/**
 * The moderation queue (ADR 0026): reported observations, then reported
 * places and contributor suggestions not yet reviewed, oldest first.
 * Anyone who is not a moderator gets a 404.
 */
export default async function ModerationPage({ params }: PageProps<"/[lang]/moderation">) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const dict = await getDictionary(lang);
  return (
    <main id="main" className="mx-auto w-full max-w-xl flex-1 pt-4 pb-8">
      <Suspense fallback={<p className="px-5">{dict.place.loading}</p>}>
        <Queue lang={lang} dict={dict} />
      </Suspense>
    </main>
  );
}

const day = (date: Date) => todayInTunis(date);

async function Queue({ lang, dict }: { lang: Locale; dict: Dictionary }) {
  if (!(await readModerator())) notFound();
  const t = dict.moderation;

  const [observationReports, placeReports] = await Promise.all([
    repo.openObservationReports(db()),
    repo.openPlaceReports(db()),
  ]);
  const observationGroups = groupReports(observationReports);
  const placeGroups = new Map(groupReports(placeReports).map((g) => [g.targetId, g]));
  const [observations, places] = await Promise.all([
    repo.observationsByIds(db(), observationGroups.map((g) => g.targetId)),
    repo.placesToModerate(db(), [...placeGroups.keys()]),
  ]);
  const observationById = new Map(observations.map((o) => [o.id, o]));
  // What has waited longest first: the first report, or the day it was added.
  const placeEntries = places
    .map((place) => ({ place, group: placeGroups.get(place.id) ?? null }))
    .sort(
      (a, b) =>
        (a.group?.firstReportedAt ?? a.place.createdAt).getTime() -
        (b.group?.firstReportedAt ?? b.place.createdAt).getTime(),
    );
  const labels = accessLabels(dict);

  return (
    <>
      <div className="px-5">
        <h1 className="text-display font-bold">{t.title}</h1>
        <p className="mt-2 text-body-m text-muted">{t.intro}</p>
      </div>

      {observationGroups.length === 0 && placeEntries.length === 0 && (
        <p role="status" className="mt-6 px-5">
          {t.empty}
        </p>
      )}

      {observationGroups.length > 0 && (
        <section aria-labelledby="reported-observations" className="mt-6">
          <h2 id="reported-observations" className="px-5 pb-2 text-title-m font-semibold">
            {t.observationsHeading}
          </h2>
          <ol>
            {observationGroups.map((group) => {
              const observation = observationById.get(group.targetId);
              if (!observation) return null;
              const headingId = `moderate-observation-${observation.id}`;
              const author = observation.authorName ?? dict.place.formerContributor;
              return (
                <li key={observation.id} className="band">
                  <article aria-labelledby={headingId} className="space-y-3.5 px-5 py-5">
                    <div>
                      <h3 id={headingId} className="text-title-s font-semibold">
                        <Link href={`/${lang}/places/${observation.placeId}#observation-${observation.id}`} className="link-inline">
                          {observation.placeName}
                        </Link>
                      </h3>
                      <p className="text-caption text-muted">
                        {format(t.byAuthor, { name: author, date: formatDate(lang, observation.observedOn) })}
                      </p>
                    </div>
                    <Reports lang={lang} dict={dict} target="observation" group={group} />
                    <AccessStrip
                      items={accessibilityFeatures.map((feature) => ({ feature, state: observation.answers[feature] }))}
                      labels={labels}
                      label={dict.access.observationLabel}
                    />
                    <EntranceLine lang={lang} labels={dict} entrance={observation.entrance} />
                    {observation.photoId && (
                      <PhotoView
                        src={photoUrl(observation.photoId)}
                        alt={observation.photoAlt ?? ""}
                        size={observation.photoSize}
                        showLabel={dict.place.showPhoto}
                      />
                    )}
                    {observation.note && <p className="whitespace-pre-line">{observation.note}</p>}
                    <div className="flex flex-wrap gap-2">
                      <form action={keepObservation.bind(null, observation.id)}>
                        <button type="submit" className="btn btn-secondary btn-small">
                          {t.keep}
                        </button>
                      </form>
                      {observation.photoId && (
                        <form action={removePhoto.bind(null, observation.id)}>
                          <button type="submit" className="btn btn-secondary btn-small">
                            {t.removePhoto}
                          </button>
                        </form>
                      )}
                      <form action={hideObservation.bind(null, observation.id)}>
                        <button type="submit" className="btn btn-primary btn-small">
                          {t.hideObservation}
                        </button>
                      </form>
                    </div>
                  </article>
                </li>
              );
            })}
          </ol>
        </section>
      )}

      {placeEntries.length > 0 && (
        <section aria-labelledby="places-to-check" className="band mt-6">
          <h2 id="places-to-check" className="px-5 pt-5 pb-2 text-title-m font-semibold">
            {t.placesHeading}
          </h2>
          <ol>
            {placeEntries.map(({ place, group }) => {
              const headingId = `moderate-place-${place.id}`;
              return (
                <li key={place.id} className="border-t border-line first:border-t-0">
                  <article aria-labelledby={headingId} className="space-y-3 px-5 py-5">
                    <div>
                      <h3 id={headingId} className="text-title-s font-semibold">
                        <Link href={`/${lang}/places/${place.id}`} className="link-inline">
                          {place.name}
                        </Link>
                      </h3>
                      <p className="text-body-m text-muted">
                        {dict.categories[place.category]}
                        {place.address ? ` · ${place.address}` : ""}
                      </p>
                      <p className="text-caption text-muted">
                        {place.unreviewed
                          ? format(t.addedBy, {
                              name: place.addedBy ?? dict.place.formerContributor,
                              date: formatDate(lang, day(place.createdAt)),
                            })
                          : t.imported}
                      </p>
                    </div>
                    {group && <Reports lang={lang} dict={dict} target="place" group={group} />}
                    <p>
                      <Link href={`/${lang}/map?lat=${place.lat}&lng=${place.lng}`} className="tap-target link">
                        {t.showOnMap}
                      </Link>
                    </p>
                    <div className="flex flex-wrap gap-2">
                      <form action={keepPlace.bind(null, place.id)}>
                        <button type="submit" className="btn btn-secondary btn-small">
                          {t.keepPlace}
                        </button>
                      </form>
                      <form action={hidePlace.bind(null, place.id)}>
                        <button type="submit" className="btn btn-primary btn-small">
                          {t.hidePlace}
                        </button>
                      </form>
                    </div>
                  </article>
                </li>
              );
            })}
          </ol>
        </section>
      )}
    </>
  );
}

/** Why the item was reported: reasons with counts, and the reporters' own words. */
function Reports({
  lang,
  dict,
  target,
  group,
}: {
  lang: Locale;
  dict: Dictionary;
  target: ReportTarget;
  group: ReportGroup;
}) {
  const t = dict.moderation;
  const reasonLabels: Record<string, string> = dict.report.reasons[target];
  return (
    <div className="space-y-2 rounded-md border-s-4 border-danger bg-mist px-4 py-3">
      <p className="text-body-m font-semibold">
        {plural(lang, t.reports, group.total, { date: formatDate(lang, day(group.firstReportedAt)) })}
      </p>
      <ul className="list-disc ps-5 text-body-m">
        {group.reasons.map(({ reason, count }) => (
          <li key={reason}>
            {reasonLabels[reason]}
            {count > 1 ? ` (${count})` : ""}
          </li>
        ))}
      </ul>
      {group.notes.length > 0 && (
        <div>
          <p className="label">{t.reporterNotes}</p>
          <ul className="mt-1 space-y-1 text-body-m">
            {group.notes.map((note, i) => (
              <li key={i} className="whitespace-pre-line">
                <q>{note}</q>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

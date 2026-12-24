import type { Metadata } from "next";
import { io } from "next/cache";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { AccessStrip, accessLabels } from "@/components/access-strip";
import { EntranceLine } from "@/components/entrance-line";
import { StaleLabel } from "@/components/feed-item";
import { FocusedStatus } from "@/components/focused-status";
import { photoUrl } from "@/components/photo-url";
import { PhotoView } from "@/components/photo-view";
import { BackButton } from "@/components/top-bar";
import { isLocale, type Locale } from "@/i18n/config";
import { format, formatDate, getDictionary, plural, type Dictionary } from "@/i18n/dictionaries";
import { correctionBlock } from "@/modules/observations/correction";
import { accessibilityFeatures } from "@/modules/observations/features";
import { isObservationStale } from "@/modules/observations/summary";
import { db } from "@/server/db/client";
import { ownObservations, type OwnObservation } from "@/server/observations/repository";
import { getViewer } from "@/server/session";
import { deleteObservation } from "./actions";

export async function generateMetadata({ params }: PageProps<"/[lang]/profile/observations">): Promise<Metadata> {
  const { lang } = await params;
  if (!isLocale(lang)) return {};
  const dict = await getDictionary(lang);
  return { title: dict.ownObservations.title, robots: { index: false } };
}

/** A contributor's own observations, to correct or delete (ADR 0027). */
export default async function OwnObservationsPage({
  params,
  searchParams,
}: PageProps<"/[lang]/profile/observations">) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const dict = await getDictionary(lang);
  return (
    <main id="main" className="mx-auto w-full max-w-xl flex-1 pb-8">
      <div className="flex h-12 items-center px-2">
        <BackButton fallback={`/${lang}/profile`} label={dict.nav.back} />
      </div>
      <h1 className="px-5 text-display font-bold">{dict.ownObservations.title}</h1>
      <Suspense fallback={<p className="mt-4 px-5">{dict.place.loading}</p>}>
        <List lang={lang} dict={dict} searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function List({
  lang,
  dict,
  searchParams,
}: {
  lang: Locale;
  dict: Dictionary;
  searchParams: PageProps<"/[lang]/profile/observations">["searchParams"];
}) {
  const t = dict.ownObservations;
  const viewer = await getViewer();
  if (!viewer) {
    return (
      <div className="space-y-4 px-5 pt-3">
        <p>{t.signInFirst}</p>
        <Link
          href={`/${lang}/sign-in?next=${encodeURIComponent(`/${lang}/profile/observations`)}`}
          className="btn btn-primary w-full"
        >
          {dict.nav.signIn}
        </Link>
      </div>
    );
  }

  const [{ deleted }, observations] = await Promise.all([searchParams, ownObservations(db(), viewer.id)]);
  // Staleness depends on today, so it is computed per request.
  await io();
  const now = new Date();

  return (
    <>
      <div className="space-y-4 px-5 pt-2">
        {typeof deleted === "string" && <FocusedStatus key={deleted} text={t.deleted} />}
        {observations.length > 0 ? (
          <p className="text-body-m text-muted">{t.intro}</p>
        ) : (
          <>
            <p>{t.empty}</p>
            <Link href={`/${lang}/observe`} className="btn btn-mint w-full">
              {t.add}
            </Link>
          </>
        )}
      </div>
      <ol className="mt-6">
        {observations.map((observation) => (
          <li key={observation.id} className="band">
            <OwnCard lang={lang} dict={dict} observation={observation} now={now} />
          </li>
        ))}
      </ol>
    </>
  );
}

function OwnCard({
  lang,
  dict,
  observation,
  now,
}: {
  lang: Locale;
  dict: Dictionary;
  observation: OwnObservation;
  now: Date;
}) {
  const t = dict.ownObservations;
  const visited = formatDate(lang, observation.observedOn);
  const names = { place: observation.placeName, date: visited };
  const block = correctionBlock(observation);
  const headingId = `own-${observation.id}-heading`;
  const stale = isObservationStale(
    {
      observedOn: observation.observedOn,
      confirmedOn: observation.latestConfirmedOn ? [observation.latestConfirmedOn] : [],
    },
    now,
  );

  return (
    <article id={`own-${observation.id}`} aria-labelledby={headingId} className="scroll-mt-4 space-y-3.5 px-5 py-5">
      <div>
        <h2 id={headingId} className="text-title-s font-semibold">
          {observation.placeName}
        </h2>
        <p className="text-caption text-muted">{format(dict.place.visitedOn, { date: visited })}</p>
      </div>
      {block === "hidden" && <p className="border-s-4 border-danger ps-3 text-body-m font-semibold">{t.hidden}</p>}
      {stale && <StaleLabel text={dict.feed.staleLabel} />}
      <AccessStrip
        items={accessibilityFeatures.map((feature) => ({ feature, state: observation.answers[feature] }))}
        labels={accessLabels(dict)}
        label={dict.access.observationLabel}
      />
      <EntranceLine lang={lang} labels={dict} entrance={observation.entrance} />
      {/* A hidden observation's photo is no longer served (ADR 0026). */}
      {observation.photoId && block !== "hidden" && (
        <PhotoView
          src={photoUrl(observation.photoId)}
          alt={observation.photoAlt ?? ""}
          size={observation.photoSize}
          showLabel={dict.place.showPhoto}
        />
      )}
      {observation.note && <p className="whitespace-pre-line">{observation.note}</p>}
      {observation.latestConfirmedOn && (
        <p className="text-caption text-muted">
          {plural(lang, dict.place.confirmedBy, observation.confirmationCount, {
            date: formatDate(lang, observation.latestConfirmedOn),
          })}
        </p>
      )}
      {block === "confirmed" && <p className="text-body-m">{t.lockedConfirmed}</p>}
      {block !== "hidden" && (
        <p>
          <Link href={`/${lang}/places/${observation.placeId}#observation-${observation.id}`} className="tap-target link">
            {t.seeOnPlace}
          </Link>
        </p>
      )}
      <div className="flex flex-wrap items-start gap-2">
        {!block && (
          <Link
            href={`/${lang}/profile/observations/${observation.id}`}
            aria-label={format(t.correctFor, names)}
            className="btn btn-secondary btn-small"
          >
            {t.correct}
          </Link>
        )}
        {/* Two steps, without JavaScript: deleting cannot be undone. */}
        <details>
          <summary
            aria-label={format(t.deleteFor, names)}
            className="btn btn-secondary btn-small cursor-pointer list-none [&::-webkit-details-marker]:hidden"
          >
            {t.delete}
          </summary>
          <form action={deleteObservation.bind(null, lang, observation.id)} className="mt-3 space-y-3">
            <p className="text-body-m">{t.deleteWarning}</p>
            <button type="submit" className="btn btn-primary btn-small">
              {t.deleteConfirm}
            </button>
          </form>
        </details>
      </div>
    </article>
  );
}

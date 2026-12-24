import type { Metadata } from "next";
import { io } from "next/cache";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ObservationForm } from "@/components/observation-form";
import { photoUrl } from "@/components/photo-url";
import { PhotoView } from "@/components/photo-view";
import { BackButton } from "@/components/top-bar";
import { isLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionaries";
import { correctionBlock, earliestCorrectedOn } from "@/modules/observations/correction";
import { todayInTunis } from "@/modules/observations/dates";
import { isUuid } from "@/modules/uuid";
import { db } from "@/server/db/client";
import { ownObservations } from "@/server/observations/repository";
import { getViewer } from "@/server/session";
import { correctObservation } from "../actions";

export async function generateMetadata({
  params,
}: PageProps<"/[lang]/profile/observations/[id]">): Promise<Metadata> {
  const { lang } = await params;
  if (!isLocale(lang)) return {};
  const dict = await getDictionary(lang);
  return { title: dict.ownObservations.correctTitle, robots: { index: false } };
}

export default function CorrectPage({ params }: PageProps<"/[lang]/profile/observations/[id]">) {
  return (
    <main id="main" className="mx-auto w-full max-w-xl flex-1">
      <Suspense>
        <Correct params={params} />
      </Suspense>
    </main>
  );
}

async function Correct({ params }: { params: PageProps<"/[lang]/profile/observations/[id]">["params"] }) {
  const { lang, id } = await params;
  if (!isLocale(lang) || !isUuid(id)) notFound();
  const [dict, viewer] = await Promise.all([getDictionary(lang), getViewer()]);
  const t = dict.ownObservations;
  const list = `/${lang}/profile/observations`;
  const header = (
    <div className="flex h-12 items-center gap-1 px-2">
      <BackButton fallback={list} label={dict.nav.back} />
      <h1 className="text-title-s font-semibold">{t.correctTitle}</h1>
    </div>
  );

  if (!viewer) {
    return (
      <>
        {header}
        <div className="space-y-4 px-5 pt-3">
          <p>{t.signInFirst}</p>
          <Link href={`/${lang}/sign-in?next=${encodeURIComponent(`${list}/${id}`)}`} className="btn btn-primary w-full">
            {dict.nav.signIn}
          </Link>
        </div>
      </>
    );
  }

  // Someone else's observation is "not found", like one that does not exist.
  const [observation] = await ownObservations(db(), viewer.id, id);
  if (!observation) notFound();
  const block = correctionBlock(observation);
  if (block) {
    return (
      <>
        {header}
        <div className="space-y-4 px-5 pt-3">
          <p>{block === "hidden" ? t.hidden : t.lockedConfirmed}</p>
          <Link href={list} className="btn btn-secondary w-full">
            {t.title}
          </Link>
        </div>
      </>
    );
  }

  await io();
  const today = todayInTunis();
  return (
    <>
      {header}
      <ObservationForm
        action={correctObservation.bind(null, lang, observation.id)}
        dict={{ observe: dict.observe, features: dict.features, answers: dict.answers, entrance: dict.entrance }}
        today={today}
        earliest={earliestCorrectedOn(today, observation.observedOn)}
        displayName={viewer.displayName ?? ""}
        placeName={observation.placeName}
        initial={{
          observedOn: observation.observedOn,
          answers: observation.answers,
          entrance: observation.entrance,
          note: observation.note,
          photoAlt: observation.photoAlt,
          photo: observation.photoId ? (
            <PhotoView
              src={photoUrl(observation.photoId)}
              alt={observation.photoAlt ?? ""}
              size={observation.photoSize}
              showLabel={dict.place.showPhoto}
            />
          ) : null,
        }}
      />
    </>
  );
}

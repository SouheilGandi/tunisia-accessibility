import { X } from "lucide-react";
import type { Metadata } from "next";
import { io } from "next/cache";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { savePseudonym } from "@/app/[lang]/pseudonym/actions";
import { ObservationForm } from "@/components/observation-form";
import { PseudonymForm } from "@/components/pseudonym-form";
import { isLocale, type Locale } from "@/i18n/config";
import { avatarFor } from "@/modules/accounts/avatars";
import { getDictionary, type Dictionary } from "@/i18n/dictionaries";
import { todayInTunis } from "@/modules/observations/dates";
import { earliestObservedOn } from "@/modules/observations/observation";
import { getPlace } from "@/server/places/queries";
import { getViewer } from "@/server/session";
import { createObservation } from "../actions";

export async function generateMetadata({
  params,
}: PageProps<"/[lang]/places/[id]/observe">): Promise<Metadata> {
  const { lang } = await params;
  if (!isLocale(lang)) return {};
  const dict = await getDictionary(lang);
  return { title: dict.observe.title, robots: { index: false } };
}

export default function ObservePage({ params }: PageProps<"/[lang]/places/[id]/observe">) {
  return (
    <main id="main" className="mx-auto w-full max-w-xl flex-1">
      <Suspense>
        <Observe params={params} />
      </Suspense>
    </main>
  );
}

async function Observe({ params }: { params: PageProps<"/[lang]/places/[id]/observe">["params"] }) {
  const { lang, id } = await params;
  if (!isLocale(lang)) notFound();
  const [dict, place, viewer] = await Promise.all([getDictionary(lang), getPlace(id), getViewer()]);
  if (!place) notFound();

  const here = `/${lang}/places/${place.id}/observe`;
  const header = (
    <div className="flex h-12 items-center gap-1 px-2">
      <Link
        href={`/${lang}/places/${place.id}`}
        aria-label={dict.nav.close}
        className="flex size-12 shrink-0 items-center justify-center rounded-full"
      >
        <X size={24} strokeWidth={2} aria-hidden="true" />
      </Link>
      <h1 className="text-title-s font-semibold">{dict.observe.title}</h1>
    </div>
  );

  // Missing steps are shown here rather than redirected to: the client
  // router remembers a redirect and would replay it after signing in.
  if (!viewer) {
    return (
      <>
        {header}
        <div className="space-y-4 px-5 pt-3">
          <p className="text-title-m font-semibold">{place.name}</p>
          <p>{dict.observe.signInFirst}</p>
          <Link href={`/${lang}/sign-in?next=${encodeURIComponent(here)}`} className="btn btn-primary w-full">
            {dict.nav.signIn}
          </Link>
        </div>
      </>
    );
  }
  if (!viewer.displayName) {
    return (
      <>
        {header}
        <div className="px-5 pt-3">
        <h2 className="text-title-m font-semibold">{dict.pseudonym.title}</h2>
        <p className="mt-2">{dict.pseudonym.intro}</p>
        <PseudonymForm
          action={savePseudonym.bind(null, lang, here)}
          dict={dict.pseudonym}
          avatarNames={dict.avatars}
          current={null}
          currentAvatar={avatarFor(viewer.avatar, viewer.id)}
        />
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
        action={createObservation.bind(null, lang as Locale, place.id)}
        dict={pickFormDict(dict)}
        today={today}
        earliest={earliestObservedOn(today)}
        displayName={viewer.displayName}
        placeName={place.name}
        changePlaceHref={`/${lang}/observe`}
      />
    </>
  );
}

/** Only the strings the form needs go to the browser. */
function pickFormDict({ observe, features, answers, entrance }: Dictionary) {
  return { observe, features, answers, entrance };
}

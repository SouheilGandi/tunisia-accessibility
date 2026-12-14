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
    <main id="main" className="mx-auto w-full max-w-3xl flex-1 px-4 py-6">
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
    <>
      <h1 className="text-2xl font-bold">{dict.observe.title}</h1>
      <p className="mt-1 text-lg">
        <Link href={`/${lang}/places/${place.id}`} className="tap-target underline">
          {place.name}
        </Link>
      </p>
    </>
  );

  // Missing steps are shown here rather than redirected to: the client
  // router remembers a redirect and would replay it after signing in.
  if (!viewer) {
    return (
      <>
        {header}
        <p className="mt-3">{dict.observe.signInFirst}</p>
        <p className="mt-2">
          <Link
            href={`/${lang}/sign-in?next=${encodeURIComponent(here)}`}
            className="inline-flex min-h-11 items-center rounded bg-[#0b5394] px-5 text-lg font-medium text-white"
          >
            {dict.nav.signIn}
          </Link>
        </p>
      </>
    );
  }
  if (!viewer.displayName) {
    return (
      <>
        {header}
        <h2 className="mt-6 text-xl font-semibold">{dict.pseudonym.title}</h2>
        <p className="mt-2">{dict.pseudonym.intro}</p>
        <PseudonymForm
          action={savePseudonym.bind(null, lang, here)}
          dict={dict.pseudonym}
          avatarNames={dict.avatars}
          current={null}
          currentAvatar={avatarFor(viewer.avatar, viewer.id)}
        />
      </>
    );
  }

  await io();
  const today = todayInTunis();
  return (
    <>
      {header}
      <p className="mt-3">{dict.observe.intro}</p>
      <ObservationForm
        action={createObservation.bind(null, lang as Locale, place.id)}
        dict={pickFormDict(dict)}
        today={today}
        earliest={earliestObservedOn(today)}
        displayName={viewer.displayName}
      />
    </>
  );
}

/** Only the strings the form needs go to the browser. */
function pickFormDict({ observe, features, answers }: Dictionary) {
  return { observe, features, answers };
}

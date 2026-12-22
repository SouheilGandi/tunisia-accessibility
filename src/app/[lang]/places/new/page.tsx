import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { savePseudonym } from "@/app/[lang]/pseudonym/actions";
import { PlaceSuggestionForm } from "@/components/place-suggestion-form";
import { PseudonymForm } from "@/components/pseudonym-form";
import { BackButton } from "@/components/top-bar";
import { isLocale, type Locale } from "@/i18n/config";
import { avatarFor } from "@/modules/accounts/avatars";
import { getDictionary, type Dictionary } from "@/i18n/dictionaries";
import { getViewer } from "@/server/session";
import { suggestPlace } from "./actions";

export async function generateMetadata({ params }: PageProps<"/[lang]/places/new">): Promise<Metadata> {
  const { lang } = await params;
  if (!isLocale(lang)) return {};
  const dict = await getDictionary(lang);
  return { title: dict.newPlace.title, robots: { index: false } };
}

export default async function NewPlacePage({ params, searchParams }: PageProps<"/[lang]/places/new">) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const dict = await getDictionary(lang);
  return (
    <main id="main" className="mx-auto w-full max-w-xl flex-1 pb-8">
      <div className="flex h-12 items-center px-2">
        <BackButton fallback={`/${lang}/search`} label={dict.nav.back} />
      </div>
      <div className="px-5">
        <h1 className="text-title-l font-semibold">{dict.newPlace.title}</h1>
        <p className="mt-3">{dict.newPlace.intro}</p>
        <Suspense>
          <Content lang={lang} dict={dict} searchParams={searchParams} />
        </Suspense>
      </div>
    </main>
  );
}

const coordinate = (value: unknown, min: number, max: number) => {
  const n = typeof value === "string" ? Number(value) : NaN;
  return Number.isFinite(n) && n >= min && n <= max ? n : null;
};

async function Content({
  lang,
  dict,
  searchParams,
}: {
  lang: Locale;
  dict: Dictionary;
  searchParams: PageProps<"/[lang]/places/new">["searchParams"];
}) {
  const query = await searchParams;
  const viewer = await getViewer();
  const lat = coordinate(query.lat, -90, 90);
  const lng = coordinate(query.lng, -180, 180);
  const name = typeof query.name === "string" ? query.name.slice(0, 120) : "";
  const params = new URLSearchParams();
  if (lat !== null && lng !== null) {
    params.set("lat", String(lat));
    params.set("lng", String(lng));
  }
  if (name) params.set("name", name);
  const here = `/${lang}/places/new${params.size ? `?${params}` : ""}`;

  // Shown in place rather than redirected to, like the observation form.
  if (!viewer) {
    return (
      <>
        <p className="mt-3">{dict.newPlace.signInFirst}</p>
        <p className="mt-2">
          <Link
            href={`/${lang}/sign-in?next=${encodeURIComponent(here)}`}
            className="btn btn-primary w-full"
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
        <h2 className="mt-6 text-title-m font-semibold">{dict.pseudonym.title}</h2>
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
  return (
    <PlaceSuggestionForm
      action={suggestPlace.bind(null, lang)}
      lang={lang}
      dict={{ newPlace: dict.newPlace, categories: dict.categories }}
      initial={{ name, lat, lng }}
    />
  );
}

import { X } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ReportForm } from "@/components/report-form";
import { isLocale, type Locale } from "@/i18n/config";
import { format, formatDate, getDictionary, type Dictionary } from "@/i18n/dictionaries";
import { reportReasons, type ReportTarget } from "@/modules/moderation/reports";
import { db } from "@/server/db/client";
import { reportTargetSummary } from "@/server/moderation/repository";
import { sendReport } from "./actions";

export async function generateMetadata({ params }: PageProps<"/[lang]/report">): Promise<Metadata> {
  const { lang } = await params;
  if (!isLocale(lang)) return {};
  const dict = await getDictionary(lang);
  return { title: dict.report.titleObservation, robots: { index: false } };
}

const isUuid = (value: unknown): value is string =>
  typeof value === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);

/** Report an observation (?observation=id) or a place (?place=id) to the moderators (ADR 0026). */
export default async function ReportPage({ params, searchParams }: PageProps<"/[lang]/report">) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const dict = await getDictionary(lang);

  return (
    <main id="main" className="mx-auto w-full max-w-xl flex-1 pt-2 pb-8">
      <Suspense fallback={<p className="px-5 pt-4">{dict.place.loading}</p>}>
        <Report lang={lang} dict={dict} searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function Report({
  lang,
  dict,
  searchParams,
}: {
  lang: Locale;
  dict: Dictionary;
  searchParams: PageProps<"/[lang]/report">["searchParams"];
}) {
  const query = await searchParams;
  const target: ReportTarget | null = isUuid(query.observation) ? "observation" : isUuid(query.place) ? "place" : null;
  const id = target === "observation" ? query.observation : query.place;
  if (!target || !isUuid(id)) notFound();
  const summary = await reportTargetSummary(db(), target, id);
  if (!summary) notFound();

  const t = dict.report;
  const placeHref = `/${lang}/places/${summary.placeId}`;
  const backHref = target === "observation" ? `${placeHref}#observation-${id}` : placeHref;
  const reasonLabels: Record<string, string> = t.reasons[target];

  return (
    <>
      <div className="flex items-center gap-1 px-2">
        <Link href={backHref} aria-label={dict.nav.close} className="flex size-12 items-center justify-center">
          <X size={24} strokeWidth={2} aria-hidden="true" />
        </Link>
        <h1 className="text-title-s font-semibold">{target === "observation" ? t.titleObservation : t.titlePlace}</h1>
      </div>
      <div className="space-y-5 px-5 pt-3">
        <div className="space-y-1">
          <p className="font-semibold">
            {target === "observation" && summary.observedOn
              ? format(t.aboutObservation, {
                  name: summary.authorName ?? dict.place.formerContributor,
                  place: summary.placeName,
                  date: formatDate(lang, summary.observedOn),
                })
              : summary.placeName}
          </p>
          <p className="text-body-m text-muted">{t.intro}</p>
        </div>
        <ReportForm
          action={sendReport.bind(null, target, id)}
          reasons={reportReasons[target].map((value) => ({ value, label: reasonLabels[value] }))}
          dict={t}
          backHref={backHref}
        />
      </div>
    </>
  );
}

import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries";
import { format, formatDate } from "@/i18n/format";
import type { NeedReport } from "@/modules/observations/needs";

export type NeedLabels = Pick<Dictionary, "features" | "needs">;

/** Why a place is in the filtered list: each need, its date, and any doubt. */
export function NeedLines({ lang, labels, needs }: { lang: Locale; labels: NeedLabels; needs: NeedReport[] }) {
  return needs.map((need) => (
    <span key={need.feature} className="block text-body-m">
      {format(need.state === "mixed" ? labels.needs.mixed : labels.needs.yes, {
        feature: labels.features[need.feature].label,
        date: formatDate(lang, need.lastSeenOn),
      })}
      {need.stale && <strong className="font-semibold"> {labels.needs.stale}</strong>}
    </span>
  ));
}

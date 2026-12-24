import type { Locale } from "@/i18n/config";
import { format, formatList } from "@/i18n/format";
import { hasEntranceDetails, type EntranceDetails } from "@/modules/observations/entrance";
import type { AccessLabels } from "./access-strip";

/** "At the entrance: 2 steps and portable ramp", or nothing when nobody noted it. */
export function EntranceLine({
  lang,
  labels,
  entrance,
}: {
  lang: Locale;
  labels: Pick<AccessLabels, "entrance">;
  entrance: EntranceDetails;
}) {
  if (!hasEntranceDetails(entrance)) return null;
  const t = labels.entrance;
  const details = [
    entrance.steps !== "notChecked" && t.stepsText[entrance.steps],
    entrance.ramp !== "notChecked" && t.rampText[entrance.ramp],
  ].filter((text) => text !== false);
  return <p className="text-body-m">{format(t.line, { details: formatList(lang, details) })}</p>;
}

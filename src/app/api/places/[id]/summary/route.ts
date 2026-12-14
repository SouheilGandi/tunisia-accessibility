import { io } from "next/cache";
import { summarizeFeatures, featureState } from "@/modules/observations/summary";
import { observationsForPlace } from "@/server/observations/queries";
import { getPlace } from "@/server/places/queries";

const isUuid = (value: string) =>
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);

/**
 * What the map's place sheet shows: one state per checklist item (unknown
 * and mixed included, never a score), how many observations there are and
 * the date of the most recent.
 */
export async function GET(_request: Request, { params }: RouteContext<"/api/places/[id]/summary">) {
  const { id } = await params;
  const place = isUuid(id) ? await getPlace(id) : null;
  if (!place) return Response.json({ error: "not found" }, { status: 404 });
  const observations = await observationsForPlace(place.id);
  // Staleness depends on today.
  await io();
  const summary = summarizeFeatures(
    observations.map((o) => ({
      id: o.id,
      observedOn: o.observedOn,
      answers: o.answers,
      confirmedOn: o.confirmations.map((c) => c.confirmedOn),
    })),
    new Date(),
  );
  return Response.json({
    observationCount: observations.length,
    latestObservedOn: observations[0]?.observedOn ?? null,
    states: summary.map((item) => ({ feature: item.feature, state: featureState(item) })),
  });
}

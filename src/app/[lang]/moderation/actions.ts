"use server";

import { refresh, updateTag } from "next/cache";
import { notFound } from "next/navigation";
import { db } from "@/server/db/client";
import { readModerator } from "@/server/moderation/access";
import * as repo from "@/server/moderation/repository";
import { observationTags } from "@/server/observations/queries";

// Every action checks the role again: a server action can be called
// directly, not only from the queue page.
async function moderatorId(): Promise<string> {
  const moderator = await readModerator();
  if (!moderator) notFound();
  return moderator.id;
}

function observationsChanged(placeId: string) {
  updateTag(observationTags.place(placeId));
  updateTag(observationTags.all);
}

function placeChanged(placeId: string) {
  updateTag(`place:${placeId}`);
  updateTag("places");
}

/** The reports were unfounded: close them and leave the observation as it is. */
export async function keepObservation(observationId: string) {
  await repo.resolveReports(db(), "observation", observationId, "kept", await moderatorId());
  refresh();
}

/** Deletes the photo for good (a face, a number plate) and keeps the rest. */
export async function removePhoto(observationId: string) {
  const by = await moderatorId();
  const placeId = await repo.removeObservationPhoto(db(), observationId);
  if (placeId) {
    await repo.resolveReports(db(), "observation", observationId, "photoRemoved", by);
    observationsChanged(placeId);
  }
  refresh();
}

/** Takes the observation off every page. It stays in the database and can be restored. */
export async function hideObservation(observationId: string) {
  const by = await moderatorId();
  const placeId = await repo.hideObservation(db(), observationId);
  await repo.resolveReports(db(), "observation", observationId, "hidden", by);
  if (placeId) observationsChanged(placeId);
  refresh();
}

/** The place is real and right: close its reports and mark a suggestion as reviewed. */
export async function keepPlace(placeId: string) {
  await repo.resolveReports(db(), "place", placeId, "kept", await moderatorId());
  await repo.markPlaceReviewed(db(), placeId);
  placeChanged(placeId);
  refresh();
}

/** Spam, a duplicate or a place that is gone: hide it and its observations. */
export async function hidePlace(placeId: string) {
  if (await repo.hidePlace(db(), placeId, await moderatorId())) {
    placeChanged(placeId);
    observationsChanged(placeId);
  }
  refresh();
}

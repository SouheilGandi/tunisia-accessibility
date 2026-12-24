"use server";

import { updateTag } from "next/cache";
import { headers } from "next/headers";
import { redirect, RedirectType } from "next/navigation";
import type { Locale } from "@/i18n/config";
import { deleteAccount as deleteAccountRows } from "@/server/accounts/repository";
import { auth } from "@/server/auth";
import { db } from "@/server/db/client";
import { observationTags } from "@/server/observations/queries";
import { readViewer } from "@/server/session";

/** Deletes the viewer's account for good, and their observations if they ask (ADR 0032). */
export async function deleteAccount(lang: Locale, form: FormData) {
  const page = `/${lang}/profile/delete`;
  const viewer = await readViewer();
  if (!viewer) redirect(`/${lang}/sign-in?next=${encodeURIComponent(page)}`);
  // The browser already requires the box; this is for anything that skips it.
  if (form.get("understood") !== "on") redirect(page, RedirectType.replace);

  await deleteAccountRows(db(), viewer.id, { withObservations: form.get("withObservations") === "on" });
  // The session row is gone with the account; this removes its cookie.
  await auth().api.signOut({ headers: await headers() });
  // Every observation list, place pages included, carries this tag.
  updateTag(observationTags.all);
  redirect(`/${lang}/profile?deleted=account`, RedirectType.replace);
}

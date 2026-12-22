"use server";

import { updateTag } from "next/cache";
import { redirect, RedirectType } from "next/navigation";
import { safeReturnPath, type Locale } from "@/i18n/config";
import { isAvatarId } from "@/modules/accounts/avatars";
import { validatePseudonym, type PseudonymError } from "@/modules/contributors/pseudonym";
import { setAvatar } from "@/server/accounts/repository";
import { db } from "@/server/db/client";
import { setDisplayName } from "@/server/observations/repository";
import { observationTags } from "@/server/observations/queries";
import { readViewer } from "@/server/session";

export interface PseudonymState {
  error?: PseudonymError | "taken" | "chooseAvatar";
  value?: string;
  avatar?: string;
}

export async function savePseudonym(
  lang: Locale,
  next: string,
  _prev: PseudonymState,
  form: FormData,
): Promise<PseudonymState> {
  const target = safeReturnPath(lang, next);
  const viewer = await readViewer();
  if (!viewer) redirect(`/${lang}/sign-in?next=${encodeURIComponent(target)}`);

  const raw = String(form.get("displayName") ?? "");
  const avatar = String(form.get("avatar") ?? "");
  const result = validatePseudonym(raw);
  if (!result.ok) return { error: result.errors[0], value: raw, avatar };
  if (!isAvatarId(avatar)) return { error: "chooseAvatar", value: raw, avatar };
  if (!(await setDisplayName(db(), viewer.id, result.value))) {
    return { error: "taken", value: raw, avatar };
  }
  await setAvatar(db(), viewer.id, avatar);
  // Pseudonyms and avatars appear on every observation list.
  updateTag(observationTags.all);
  redirect(target, RedirectType.replace);
}

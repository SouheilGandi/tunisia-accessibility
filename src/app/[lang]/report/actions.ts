"use server";

import { validateReport, type ReportError, type ReportTarget } from "@/modules/moderation/reports";
import { attemptGuard } from "@/server/accounts/limits";
import { db } from "@/server/db/client";
import { insertReport, reportTargetSummary } from "@/server/moderation/repository";
import { readViewer } from "@/server/session";

export interface ReportFormState {
  errors: (ReportError | "notFound" | "tooMany")[];
  sent?: boolean;
}

const text = (value: FormDataEntryValue | null) => (typeof value === "string" ? value : "");

/**
 * Sends an observation or a place to the moderation queue (ADR 0026).
 * Signed-out visitors can report too: someone who finds their face in a
 * photo may not have an account. Nothing is hidden until a moderator decides.
 */
export async function sendReport(
  target: ReportTarget,
  targetId: string,
  _prev: ReportFormState,
  form: FormData,
): Promise<ReportFormState> {
  const result = validateReport({ target, reason: text(form.get("reason")), note: text(form.get("note")) });
  if (!result.ok) return { errors: result.errors };
  if (!(await reportTargetSummary(db(), target, targetId))) return { errors: ["notFound"] };

  const viewer = await readViewer();
  const guard = await attemptGuard("reportSent", viewer?.id ?? null);
  if (guard.limited) return { errors: ["tooMany"] };
  await insertReport(db(), { target, targetId, ...result.value, reporterId: viewer?.id ?? null });
  await guard.record();
  return { errors: [], sent: true };
}

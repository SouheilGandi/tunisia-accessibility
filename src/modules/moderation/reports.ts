/**
 * Reports send a published observation or place to the moderation queue
 * (ADR 0016, ADR 0026). Anyone can report; nothing is hidden until a
 * moderator decides. Framework-free: the server stores, this decides.
 */

export const reportTargets = ["observation", "place"] as const;
export type ReportTarget = (typeof reportTargets)[number];

/** Why an observation is reported. "privacy" covers faces, number plates and personal details. */
export const observationReportReasons = ["incorrect", "privacy", "offensive", "spam", "other"] as const;
/** Why a place is reported. */
export const placeReportReasons = ["incorrect", "duplicate", "closed", "spam", "other"] as const;

export type ObservationReportReason = (typeof observationReportReasons)[number];
export type PlaceReportReason = (typeof placeReportReasons)[number];
export type ReportReason = ObservationReportReason | PlaceReportReason;

export const reportReasons: Record<ReportTarget, readonly ReportReason[]> = {
  observation: observationReportReasons,
  place: placeReportReasons,
};

export const maxReportNoteLength = 500;

export type ReportError = "reasonMissing" | "noteMissing" | "noteTooLong";

export interface ReportInput {
  target: ReportTarget;
  reason: string;
  note: string;
}

export interface ValidReport {
  reason: ReportReason;
  note: string | null;
}

export function validateReport(
  input: ReportInput,
): { ok: true; value: ValidReport } | { ok: false; errors: ReportError[] } {
  const errors: ReportError[] = [];
  const reason = reportReasons[input.target].find((r) => r === input.reason);
  const note = input.note.trim();
  if (!reason) errors.push("reasonMissing");
  // "Other" says nothing on its own.
  if (reason === "other" && note.length === 0) errors.push("noteMissing");
  if (note.length > maxReportNoteLength) errors.push("noteTooLong");
  if (errors.length > 0 || !reason) return { ok: false, errors };
  return { ok: true, value: { reason, note: note || null } };
}

/** What a moderator decided about the reports on one observation or place. */
export const resolutions = ["kept", "photoRemoved", "hidden", "reviewed"] as const;
export type Resolution = (typeof resolutions)[number];

export interface OpenReport {
  targetId: string;
  reason: ReportReason;
  note: string | null;
  createdAt: Date;
}

export interface ReportGroup {
  targetId: string;
  /** How many open reports give each reason, most frequent first. */
  reasons: { reason: ReportReason; count: number }[];
  /** Notes left by reporters, oldest first. */
  notes: string[];
  total: number;
  firstReportedAt: Date;
}

/**
 * One queue entry per reported item, oldest first: what has waited longest
 * is handled first, however many times it was reported.
 */
export function groupReports(reports: OpenReport[]): ReportGroup[] {
  const groups = new Map<string, OpenReport[]>();
  for (const report of [...reports].sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime())) {
    const list = groups.get(report.targetId) ?? [];
    list.push(report);
    groups.set(report.targetId, list);
  }
  return [...groups.entries()].map(([targetId, list]) => {
    const counts = new Map<ReportReason, number>();
    for (const r of list) counts.set(r.reason, (counts.get(r.reason) ?? 0) + 1);
    return {
      targetId,
      reasons: [...counts.entries()]
        .map(([reason, count]) => ({ reason, count }))
        .sort((a, b) => b.count - a.count),
      notes: list.flatMap((r) => (r.note ? [r.note] : [])),
      total: list.length,
      firstReportedAt: list[0].createdAt,
    };
  });
}

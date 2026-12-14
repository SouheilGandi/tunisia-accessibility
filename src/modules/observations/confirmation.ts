import { isIsoDate, type IsoDate } from "./dates";
import type { Result } from "./observation";

/**
 * "Confirm (I was there too)": another contributor's own dated visit that
 * matched the observation (ADR 0012). It is the only endorsement in the
 * pilot; there are no likes or votes.
 */
export type ConfirmationError =
  | "ownObservation"
  | "alreadyConfirmed"
  | "invalidDate"
  | "futureDate"
  | "beforeObservation";

export interface ConfirmationContext {
  observationAuthorId: string;
  observedOn: IsoDate;
  userId: string;
  alreadyConfirmed: boolean;
}

export function validateConfirmation(
  context: ConfirmationContext,
  rawConfirmedOn: string,
  today: IsoDate,
): Result<IsoDate, ConfirmationError> {
  if (context.userId === context.observationAuthorId) {
    return { ok: false, errors: ["ownObservation"] };
  }
  if (context.alreadyConfirmed) return { ok: false, errors: ["alreadyConfirmed"] };

  const confirmedOn = rawConfirmedOn.trim();
  if (!isIsoDate(confirmedOn)) return { ok: false, errors: ["invalidDate"] };
  if (confirmedOn > today) return { ok: false, errors: ["futureDate"] };
  // A visit before the observed one cannot confirm what was seen later.
  if (confirmedOn < context.observedOn) return { ok: false, errors: ["beforeObservation"] };
  return { ok: true, value: confirmedOn };
}

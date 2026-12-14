/**
 * Limits on password guesses and on emails we send (ADR 0023), and on
 * reports (ADR 0026). Wrong passwords are limited per account and per
 * network address; emails per address and per network, which also protects
 * the free plan's 300 emails a day; reports per account and per network, so
 * one person cannot flood the queue. Framework-free: the server counts
 * recent attempts, this decides.
 */
export type AttemptKind = "signInFailure" | "emailSent" | "reportSent";

interface Limit {
  windowMinutes: number;
  /** Per account (sign-in, reports) or per email address (emails sent). */
  perTarget: number;
  /** Per network address. */
  perIp: number;
}

export const attemptLimits: Record<AttemptKind, Limit> = {
  signInFailure: { windowMinutes: 15, perTarget: 5, perIp: 20 },
  emailSent: { windowMinutes: 60, perTarget: 3, perIp: 10 },
  reportSent: { windowMinutes: 60, perTarget: 10, perIp: 20 },
};

export function isLimited(
  kind: AttemptKind,
  recent: { target: number; ip: number | null },
): boolean {
  const limit = attemptLimits[kind];
  return recent.target >= limit.perTarget || (recent.ip !== null && recent.ip >= limit.perIp);
}

/**
 * Requests from the machine itself (local development and end-to-end
 * tests) are not counted per address. In production the hosting provider
 * always passes the visitor's address.
 */
export function isLoopback(ip: string): boolean {
  return ip === "::1" || ip === "127.0.0.1" || ip === "::ffff:127.0.0.1" || ip.startsWith("127.");
}

/** The visitor's address from `x-forwarded-for`: the first entry is the client. */
export function clientIpFrom(forwardedFor: string | null): string | null {
  const first = forwardedFor?.split(",")[0]?.trim();
  return first ? first : null;
}

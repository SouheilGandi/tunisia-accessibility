import "server-only";
import { createHmac } from "node:crypto";
import { headers } from "next/headers";
import { attemptLimits, clientIpFrom, isLimited, isLoopback, type AttemptKind } from "@/modules/accounts/limits";
import { db } from "@/server/db/client";
import { serverEnv } from "@/server/env";
import { countAttempts, recordAttempts } from "./repository";

/** A keyed hash, so the table never holds an email or a network address. */
function hashKey(value: string): string {
  return createHmac("sha256", serverEnv().BETTER_AUTH_SECRET).update(value).digest("base64url");
}

async function ipKey(): Promise<string | null> {
  const ip = clientIpFrom((await headers()).get("x-forwarded-for"));
  return ip && !isLoopback(ip) ? hashKey(`ip:${ip}`) : null;
}

/**
 * One limit check for an account or email address (`target`) and for the
 * visitor's network address. `record` adds an attempt to both counts.
 */
export async function attemptGuard(kind: AttemptKind, target: string | null) {
  const targetKey = target ? hashKey(`target:${target}`) : null;
  const ip = await ipKey();
  const { windowMinutes } = attemptLimits[kind];
  const [targetCount, ipCount] = await Promise.all([
    targetKey ? countAttempts(db(), kind, targetKey, windowMinutes) : 0,
    ip ? countAttempts(db(), kind, ip, windowMinutes) : null,
  ]);
  return {
    limited: isLimited(kind, { target: targetCount, ip: ipCount }),
    record: () => recordAttempts(db(), kind, [targetKey, ip].filter((k): k is string => k !== null)),
  };
}

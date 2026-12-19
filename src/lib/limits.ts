import { createHash } from "node:crypto";
import type { KvStore } from "@/lib/store/kv";

export const KEYS = {
  sponsoredRuns: "swarmcut:sponsored:runs",
  ipLock: (ipHash: string) => `swarmcut:sponsored:ip:${ipHash}`,
  window: (scope: string, ipHash: string) => `swarmcut:rl:${scope}:${ipHash}`,
  votesTotal: (challengeId: string) => `swarmcut:votes:${challengeId}:total`,
  votesCorrect: (challengeId: string) => `swarmcut:votes:${challengeId}:correct`,
  voted: (challengeId: string, ipHash: string) => `swarmcut:voted:${challengeId}:${ipHash}`,
};

export const SPONSORED_IP_WINDOW_SEC = 600;

export interface LiveConfig {
  liveEnabled: boolean;
  maxSponsoredRuns: number;
  hasServerKey: boolean;
  sponsoredAllowed: boolean;
  sponsoredUnavailableReason: string | null;
}

export type EnvLike = Readonly<Record<string, string | undefined>>;

export function readLiveConfig(env: EnvLike, kvKind: KvStore["kind"]): LiveConfig {
  const liveEnabled = env.LIVE_CHALLENGER_ENABLED?.trim().toLowerCase() !== "false";
  const parsed = Number.parseInt(env.MAX_SPONSORED_RUNS ?? "", 10);
  const maxSponsoredRuns = Number.isFinite(parsed) && parsed >= 0 ? Math.min(parsed, 1000) : 10;
  const hasServerKey = Boolean(env.GMI_API_KEY?.trim());
  // Serverless instances do not share memory, so an in-memory counter cannot enforce a global
  // cap there. Sponsored runs on Vercel need Upstash unless the operator opts in explicitly.
  const memoryCapUnsafe = kvKind === "memory" && Boolean(env.VERCEL) && env.ALLOW_IN_MEMORY_SPEND_CAP !== "true";

  let reason: string | null = null;
  if (!liveEnabled) reason = "Live Challenger is switched off.";
  else if (!hasServerKey) reason = "No sponsored GMI key is configured on this deployment.";
  else if (maxSponsoredRuns === 0) reason = "Sponsored runs are disabled.";
  else if (memoryCapUnsafe) reason = "Sponsored runs need a shared spend counter (Upstash) on this deployment.";

  return { liveEnabled, maxSponsoredRuns, hasServerKey, sponsoredAllowed: reason === null, sponsoredUnavailableReason: reason };
}

export async function remainingSponsoredRuns(kv: KvStore, max: number): Promise<number> {
  const used = (await kv.get(KEYS.sponsoredRuns)) ?? 0;
  return Math.max(0, max - used);
}

/** Atomically claims one sponsored run. Over-claims are rolled back immediately. */
export async function reserveSponsoredRun(kv: KvStore, max: number): Promise<{ ok: boolean; remaining: number }> {
  const used = await kv.incr(KEYS.sponsoredRuns);
  if (used > max) {
    await kv.decr(KEYS.sponsoredRuns);
    return { ok: false, remaining: 0 };
  }
  return { ok: true, remaining: Math.max(0, max - used) };
}

export async function refundSponsoredRun(kv: KvStore): Promise<void> {
  const after = await kv.decr(KEYS.sponsoredRuns);
  if (after < 0) await kv.incr(KEYS.sponsoredRuns);
}

export async function acquireIpLock(
  kv: KvStore,
  ipHash: string,
  windowSec = SPONSORED_IP_WINDOW_SEC,
): Promise<{ ok: true } | { ok: false; retryAfterSec: number }> {
  const key = KEYS.ipLock(ipHash);
  if (await kv.setNx(key, windowSec)) return { ok: true };
  const ttl = await kv.ttl(key);
  return { ok: false, retryAfterSec: ttl > 0 ? ttl : windowSec };
}

export async function releaseIpLock(kv: KvStore, ipHash: string): Promise<void> {
  await kv.del(KEYS.ipLock(ipHash));
}

export async function fixedWindowLimit(
  kv: KvStore,
  scope: string,
  ipHash: string,
  limit: number,
  windowSec: number,
): Promise<{ ok: true } | { ok: false; retryAfterSec: number }> {
  const key = KEYS.window(scope, ipHash);
  const count = await kv.incr(key, windowSec);
  if (count <= limit) return { ok: true };
  const ttl = await kv.ttl(key);
  return { ok: false, retryAfterSec: ttl > 0 ? ttl : windowSec };
}

export function clientIp(headers: Headers): string {
  const forwarded = headers.get("x-forwarded-for");
  const first = forwarded?.split(",")[0]?.trim();
  return first || headers.get("x-real-ip")?.trim() || "unknown";
}

/** Stores only a salted hash of the IP, never the address itself. */
export function hashIp(ip: string, salt = process.env.IP_HASH_SALT ?? "swarm-cut"): string {
  return createHash("sha256").update(`${salt}:${ip}`).digest("hex").slice(0, 32);
}

import { NextResponse, type NextRequest } from "next/server";
import { DuelError, startDuel } from "@/lib/gmi/duel";
import { jsonError } from "@/lib/http";
import {
  acquireIpLock,
  clientIp,
  fixedWindowLimit,
  hashIp,
  readLiveConfig,
  refundSponsoredRun,
  releaseIpLock,
  reserveSponsoredRun,
} from "@/lib/limits";
import { getKv } from "@/lib/store/kv";
import { sanitizeApiKey, validateBrief } from "@/lib/validation";
import type { ChallengerResponse, LiveResolution } from "@/types/live";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

export async function POST(req: NextRequest) {
  const kv = getKv();
  const config = readLiveConfig(process.env, kv.kind);
  if (!config.liveEnabled) return jsonError(503, "live_disabled", "Live Challenger is switched off right now.");

  let body: { brief?: unknown; resolution?: unknown };
  try {
    body = (await req.json()) as typeof body;
  } catch {
    return jsonError(400, "bad_json", "Request body must be JSON.");
  }

  const brief = validateBrief(body?.brief);
  if (!brief.ok) return jsonError(400, "bad_brief", brief.error);

  const rawKey = req.headers.get("x-gmi-api-key");
  const byokKey = sanitizeApiKey(rawKey);
  if (rawKey && !byokKey) return jsonError(400, "bad_key", "That does not look like a GMI Cloud API key.");

  const ipHash = hashIp(clientIp(req.headers));
  const mode = byokKey ? "byok" : "sponsored";
  let apiKey: string;
  let remaining: number | null = null;
  let resolution: LiveResolution;

  try {
    if (mode === "sponsored") {
      if (!config.sponsoredAllowed) {
        return jsonError(503, "sponsored_unavailable", `${config.sponsoredUnavailableReason} Paste your own GMI key to run it.`);
      }
      const lock = await acquireIpLock(kv, ipHash);
      if (!lock.ok) {
        return jsonError(429, "ip_cooldown", "One sponsored run per visitor every 10 minutes. Paste your own GMI key to skip the line.", lock.retryAfterSec);
      }
      const reservation = await reserveSponsoredRun(kv, config.maxSponsoredRuns);
      if (!reservation.ok) {
        await releaseIpLock(kv, ipHash);
        return jsonError(429, "sponsored_exhausted", "All sponsored runs are used up. Paste your own GMI key to keep going.");
      }
      remaining = reservation.remaining;
      apiKey = process.env.GMI_API_KEY!.trim();
      resolution = "480P";
    } else {
      const limit = await fixedWindowLimit(kv, "byok", ipHash, 5, 600);
      if (!limit.ok) return jsonError(429, "byok_rate_limited", "Slow down: five runs per 10 minutes.", limit.retryAfterSec);
      apiKey = byokKey!;
      resolution = body?.resolution === "480P" ? "480P" : "720P";
    }
  } catch {
    return jsonError(503, "store_unavailable", "Spend guard is unavailable, so no run was started.");
  }

  try {
    const duel = await startDuel({ apiKey, brief: brief.brief, resolution });
    const response: ChallengerResponse = { ...duel, mode, remainingSponsoredRuns: remaining };
    return NextResponse.json(response, { status: 201 });
  } catch (err) {
    if (mode === "sponsored") {
      await Promise.allSettled([refundSponsoredRun(kv), releaseIpLock(kv, ipHash)]);
    }
    if (err instanceof DuelError) {
      const message = mode === "sponsored" && err.code === "gmi_auth" ? "The sponsored GMI key was rejected. Try your own key." : err.message;
      return jsonError(err.status, err.code, message);
    }
    return jsonError(502, "duel_failed", "Could not start the duel on GMI Cloud.");
  }
}

import { NextResponse, type NextRequest } from "next/server";
import { catalog, findChallenge } from "@/lib/catalog";
import { jsonError } from "@/lib/http";
import { clientIp, fixedWindowLimit, hashIp } from "@/lib/limits";
import { getKv } from "@/lib/store/kv";
import { readStats, recordVote } from "@/lib/votes";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const kv = getKv();
  const requested = req.nextUrl.searchParams.get("challengeId");
  const ids = requested ? [requested] : catalog.challenges.map((c) => c.id);
  if (requested && !findChallenge(requested)) return jsonError(404, "unknown_challenge", "Unknown challenge.");
  try {
    const stats = await readStats(kv, ids);
    return NextResponse.json({ persistence: kv.kind, stats });
  } catch {
    return jsonError(503, "store_unavailable", "Vote store is unavailable.");
  }
}

export async function POST(req: NextRequest) {
  let body: { challengeId?: unknown; spottedSwarm?: unknown };
  try {
    body = (await req.json()) as typeof body;
  } catch {
    return jsonError(400, "bad_json", "Request body must be JSON.");
  }
  const challenge = typeof body?.challengeId === "string" ? findChallenge(body.challengeId) : undefined;
  if (!challenge) return jsonError(400, "unknown_challenge", "Unknown challenge.");
  if (typeof body.spottedSwarm !== "boolean") return jsonError(400, "bad_vote", "spottedSwarm must be true or false.");

  const kv = getKv();
  const ipHash = hashIp(clientIp(req.headers));
  try {
    const limit = await fixedWindowLimit(kv, "vote", ipHash, 30, 600);
    if (!limit.ok) return jsonError(429, "vote_rate_limited", "Too many votes.", limit.retryAfterSec);
    const result = await recordVote(kv, challenge.id, ipHash, body.spottedSwarm);
    return NextResponse.json({ persistence: kv.kind, counted: result.counted, ...result.stats });
  } catch {
    return jsonError(503, "store_unavailable", "Vote store is unavailable.");
  }
}

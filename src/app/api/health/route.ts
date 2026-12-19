import { NextResponse } from "next/server";
import { remainingSponsoredRuns, readLiveConfig } from "@/lib/limits";
import { MODELS } from "@/lib/pricing";
import { getKv } from "@/lib/store/kv";
import type { HealthResponse } from "@/types/live";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const kv = getKv();
  const config = readLiveConfig(process.env, kv.kind);
  let remaining = 0;
  let storeReason: string | null = null;
  try {
    remaining = await remainingSponsoredRuns(kv, config.maxSponsoredRuns);
  } catch {
    storeReason = "Spend counter is unreachable.";
  }
  const reason = config.sponsoredUnavailableReason ?? storeReason ?? (remaining === 0 ? "All sponsored runs are used up." : null);
  const body: HealthResponse = {
    ok: true,
    liveChallengerEnabled: config.liveEnabled,
    sponsoredAvailable: reason === null,
    sponsoredUnavailableReason: reason,
    remainingSponsoredRuns: remaining,
    maxSponsoredRuns: config.maxSponsoredRuns,
    persistence: kv.kind,
    models: Object.values(MODELS),
  };
  return NextResponse.json(body);
}

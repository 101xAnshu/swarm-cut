import { NextResponse } from "next/server";
import { getMediaRequest, GmiHttpError } from "@/lib/gmi/client";
import { audioUrlFromOutcome, describeError, normalizeStatus, thumbnailUrlFromOutcome, videoUrlFromOutcome } from "@/lib/gmi/outcome";
import { jsonError } from "@/lib/http";
import { clientIp, fixedWindowLimit, hashIp, readLiveConfig } from "@/lib/limits";
import { getKv } from "@/lib/store/kv";
import { sanitizeApiKey } from "@/lib/validation";
import type { StatusItem, StatusResponse } from "@/types/live";

/** Shared by /api/challenger/status and /api/challenger/[id]. Every id must already be a validated UUID. */
export async function pollRequests(headers: Headers, ids: string[]) {
  const rawKey = headers.get("x-gmi-api-key");
  const byokKey = sanitizeApiKey(rawKey);
  if (rawKey && !byokKey) return jsonError(400, "bad_key", "That does not look like a GMI Cloud API key.");

  const kv = getKv();
  const config = readLiveConfig(process.env, kv.kind);
  const apiKey = byokKey ?? (config.hasServerKey ? process.env.GMI_API_KEY!.trim() : null);
  if (!apiKey) return jsonError(503, "no_key", "No GMI key is available for polling.");

  try {
    const limit = await fixedWindowLimit(kv, "poll", hashIp(clientIp(headers)), 90, 60);
    if (!limit.ok) return jsonError(429, "poll_rate_limited", "Polling too fast.", limit.retryAfterSec);
  } catch {
    // Polling is read-only and free on GMI, so a store outage should not block it.
  }

  const results = await Promise.allSettled(ids.map((id) => getMediaRequest(apiKey, id)));
  const authFailed = results.some((r) => r.status === "rejected" && r.reason instanceof GmiHttpError && (r.reason.status === 401 || r.reason.status === 403));
  if (authFailed) return jsonError(401, "gmi_auth", "GMI Cloud rejected the API key used for polling.");

  const items: StatusItem[] = results.map((r, i) => {
    const requestId = ids[i]!;
    if (r.status === "rejected") {
      const notFound = r.reason instanceof GmiHttpError && r.reason.status === 404;
      return {
        requestId,
        status: notFound ? "failed" : "queued",
        rawStatus: notFound ? "not_found" : "unreachable",
        videoUrl: null,
        thumbnailUrl: null,
        audioUrl: null,
        error: notFound ? "Request not found." : "GMI Cloud did not answer; retrying.",
      };
    }
    const req = r.value;
    const status = normalizeStatus(req.status);
    const done = status === "success";
    return {
      requestId,
      status,
      rawStatus: typeof req.status === "string" ? req.status : "unknown",
      videoUrl: done ? videoUrlFromOutcome(req.outcome) : null,
      thumbnailUrl: done ? thumbnailUrlFromOutcome(req.outcome) : null,
      audioUrl: done ? audioUrlFromOutcome(req.outcome) : null,
      ...(status === "failed" ? { error: describeError(req.error) ?? "Generation failed." } : {}),
    };
  });

  const body: StatusResponse = { items };
  return NextResponse.json(body);
}

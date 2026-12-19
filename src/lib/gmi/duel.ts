import { randomInt, randomUUID } from "node:crypto";
import { ttsCostUsd, videoCostUsd, CLIP_DURATION_SEC } from "@/lib/pricing";
import type { ChallengerResponse, LiveDirector, LiveResolution } from "@/types/live";
import { createChatCompletion, GmiHttpError, submitMediaRequest, type GmiCallOptions, type MediaRequest } from "./client";
import { audioUrlFromOutcome, describeError, normalizeStatus } from "./outcome";
import { buildDirectorMessages, fallbackDirectorScript, parseDirectorCompletion, type DirectorScript } from "./parse";
import { buildChatRequest, buildTtsRequest, buildVideoRequest } from "./payloads";
import { isGmiRequestId } from "@/lib/validation";

export class DuelError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = "DuelError";
  }
}

export type DuelResult = Omit<ChallengerResponse, "mode" | "remainingSponsoredRuns">;

async function writeScript(apiKey: string, brief: string, options: GmiCallOptions): Promise<{ script: DirectorScript; source: "deepseek" | "fallback" }> {
  try {
    const completion = await createChatCompletion(apiKey, buildChatRequest(buildDirectorMessages(brief)), options);
    const script = parseDirectorCompletion(completion);
    if (script) return { script, source: "deepseek" };
  } catch (err) {
    if (err instanceof GmiHttpError && (err.status === 401 || err.status === 403)) {
      throw new DuelError(401, "gmi_auth", "GMI Cloud rejected the API key.");
    }
    if (err instanceof GmiHttpError && err.status === 402) {
      throw new DuelError(402, "gmi_credits", "The GMI account has no credits left.");
    }
  }
  return { script: fallbackDirectorScript(brief), source: "fallback" };
}

function requestIdOf(result: PromiseSettledResult<MediaRequest>): { id: string | null; error?: string } {
  if (result.status === "rejected") {
    const message = result.reason instanceof Error ? result.reason.message : "Submission failed.";
    return { id: null, error: message.slice(0, 200) };
  }
  const id = result.value.request_id;
  if (!isGmiRequestId(id)) return { id: null, error: "GMI Cloud returned no usable request id." };
  if (normalizeStatus(result.value.status) === "failed") return { id, error: describeError(result.value.error) ?? "Rejected by GMI Cloud." };
  return { id };
}

/**
 * Writes the director scripts, then submits one solo take, the swarm takes and the narration to
 * the GMI request queue. Returns as soon as GMI has accepted the jobs; rendering is polled later.
 */
export async function startDuel(input: {
  apiKey: string;
  brief: string;
  resolution: LiveResolution;
  options?: GmiCallOptions;
}): Promise<DuelResult> {
  const { apiKey, brief, resolution, options = {} } = input;
  const { script, source } = await writeScript(apiKey, brief, options);

  const videoJobs = [brief, ...script.directors.map((d) => d.prompt)].map((prompt) =>
    submitMediaRequest(apiKey, buildVideoRequest({ prompt, resolution }), options),
  );
  const ttsJob = submitMediaRequest(apiKey, buildTtsRequest(script.narration), options);
  const [soloResult, ...swarmResults] = await Promise.allSettled(videoJobs);
  const [ttsResult] = await Promise.allSettled([ttsJob]);

  const solo = requestIdOf(soloResult!);
  const swarm = swarmResults.map(requestIdOf);
  const accepted = [solo, ...swarm].filter((r) => r.id && !r.error).length;
  if (accepted === 0) {
    const authFailure = [soloResult, ...swarmResults].some(
      (r) => r?.status === "rejected" && r.reason instanceof GmiHttpError && (r.reason.status === 401 || r.reason.status === 403),
    );
    if (authFailure) throw new DuelError(401, "gmi_auth", "GMI Cloud rejected the API key.");
    throw new DuelError(502, "gmi_submit_failed", solo.error ?? "GMI Cloud did not accept any video jobs.");
  }

  let narrationUrl: string | null = null;
  let narrationRequestId: string | null = null;
  if (ttsResult?.status === "fulfilled") {
    narrationUrl = audioUrlFromOutcome(ttsResult.value.outcome);
    if (!narrationUrl && isGmiRequestId(ttsResult.value.request_id)) narrationRequestId = ttsResult.value.request_id;
  }

  const directorMeta: LiveDirector[] = script.directors.map((d, i) => ({
    ...d,
    requestId: swarm[i]?.error ? null : (swarm[i]?.id ?? null),
    ...(swarm[i]?.error ? { error: swarm[i]!.error } : {}),
  }));

  const clipCost = videoCostUsd(resolution);
  const costSolo = solo.id && !solo.error ? clipCost : 0;
  const costSwarm = directorMeta.filter((d) => d.requestId).length * clipCost;
  const costNarration = ttsResult?.status === "fulfilled" ? ttsCostUsd(script.narration) : 0;

  return {
    duelId: randomUUID(),
    brief,
    resolution,
    durationSec: CLIP_DURATION_SEC,
    soloPrompt: brief,
    soloRequestId: solo.error ? null : solo.id,
    ...(solo.error ? { soloError: solo.error } : {}),
    swarmRequestIds: directorMeta.flatMap((d) => (d.requestId ? [d.requestId] : [])),
    directorMeta,
    leadIndex: script.leadIndex,
    scriptSource: source,
    narrationText: script.narration,
    narrationUrl,
    narrationRequestId,
    costSolo,
    costSwarm: Math.round(costSwarm * 100) / 100,
    costNarration,
    costTotal: Math.round((costSolo + costSwarm + costNarration) * 10000) / 10000,
    swarmSide: randomInt(2) === 0 ? "A" : "B",
    createdAt: new Date().toISOString(),
  };
}

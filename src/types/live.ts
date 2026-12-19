import type { Side } from "./swarm";

export type LiveResolution = "480P" | "720P";
export type LiveMode = "sponsored" | "byok";
export type ScriptSource = "deepseek" | "fallback";

export interface LiveDirector {
  name: string;
  lensStyle: string;
  prompt: string;
  requestId: string | null;
  error?: string;
}

export interface ChallengerResponse {
  duelId: string;
  brief: string;
  mode: LiveMode;
  resolution: LiveResolution;
  durationSec: number;
  soloPrompt: string;
  soloRequestId: string | null;
  soloError?: string;
  swarmRequestIds: string[];
  directorMeta: LiveDirector[];
  leadIndex: number;
  scriptSource: ScriptSource;
  narrationText: string;
  narrationUrl: string | null;
  narrationRequestId: string | null;
  costSolo: number;
  costSwarm: number;
  costNarration: number;
  costTotal: number;
  remainingSponsoredRuns: number | null;
  swarmSide: Side;
  createdAt: string;
}

export type NormalizedStatus = "queued" | "processing" | "success" | "failed";

export interface StatusItem {
  requestId: string;
  status: NormalizedStatus;
  rawStatus: string;
  videoUrl: string | null;
  thumbnailUrl: string | null;
  audioUrl: string | null;
  error?: string;
}

export interface StatusResponse {
  items: StatusItem[];
}

export interface VoteStats {
  challengeId: string;
  totalVotes: number;
  swarmCorrectVotes: number;
  accuracyPct: number | null;
}

export interface HealthResponse {
  ok: true;
  liveChallengerEnabled: boolean;
  sponsoredAvailable: boolean;
  sponsoredUnavailableReason: string | null;
  remainingSponsoredRuns: number;
  maxSponsoredRuns: number;
  persistence: "redis" | "memory";
  models: string[];
}

export interface ApiError {
  error: string;
  code: string;
  retryAfterSec?: number;
}

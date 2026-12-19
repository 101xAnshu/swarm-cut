import type { NormalizedStatus } from "@/types/live";
import type { MediaOutcome } from "./client";

const SUCCESS = new Set(["success", "finished", "succeeded", "completed"]);
const FAILURE = new Set(["failed", "cancelled", "canceled", "error"]);
const PROCESSING = new Set(["dispatched", "processing", "running", "in_progress"]);

export function normalizeStatus(raw: unknown): NormalizedStatus {
  const s = typeof raw === "string" ? raw.toLowerCase() : "";
  if (SUCCESS.has(s)) return "success";
  if (FAILURE.has(s)) return "failed";
  if (PROCESSING.has(s)) return "processing";
  return "queued";
}

function firstMediaUrl(outcome: MediaOutcome | null | undefined): string | null {
  const list = outcome?.media_urls;
  if (!Array.isArray(list)) return null;
  for (const item of list) {
    const url = typeof item === "string" ? item : item?.url;
    if (typeof url === "string" && url.trim()) return url.trim();
  }
  return null;
}

function str(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

export function videoUrlFromOutcome(outcome: MediaOutcome | null | undefined): string | null {
  return firstMediaUrl(outcome) ?? str(outcome?.video_url);
}

export function imageUrlFromOutcome(outcome: MediaOutcome | null | undefined): string | null {
  return firstMediaUrl(outcome) ?? str(outcome?.image_url);
}

export function audioUrlFromOutcome(outcome: MediaOutcome | null | undefined): string | null {
  return str(outcome?.audio_url) ?? firstMediaUrl(outcome);
}

export function thumbnailUrlFromOutcome(outcome: MediaOutcome | null | undefined): string | null {
  return str(outcome?.thumbnail_image_url);
}

export function describeError(error: unknown): string | undefined {
  if (!error) return undefined;
  if (typeof error === "string") return error.slice(0, 200);
  if (typeof error === "object" && "message" in error) return String((error as { message: unknown }).message).slice(0, 200);
  return "Generation failed.";
}

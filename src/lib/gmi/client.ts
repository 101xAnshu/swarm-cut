import { isGmiRequestId } from "@/lib/validation";
import type { ChatRequestBody, ImageRequestBody, TtsRequestBody, VideoRequestBody } from "./payloads";

export const GMI_CHAT_URL = "https://api.gmi-serving.com/v1/chat/completions";
export const GMI_QUEUE_URL = "https://console.gmicloud.ai/api/v1/ie/requestqueue/apikey/requests";

export interface MediaOutcome {
  media_urls?: Array<{ id?: string; url?: string } | string> | null;
  thumbnail_image_url?: string;
  video_url?: string;
  audio_url?: string;
  image_url?: string;
  [key: string]: unknown;
}

export interface MediaRequest {
  request_id: string;
  model?: string;
  status?: string;
  outcome?: MediaOutcome | null;
  error?: unknown;
  [key: string]: unknown;
}

export interface ChatCompletionResponse {
  choices?: Array<{
    message?: { role?: string; content?: string | null; reasoning_content?: string | null };
    finish_reason?: string | null;
  }>;
  usage?: { prompt_tokens?: number; completion_tokens?: number; total_tokens?: number };
}

export class GmiHttpError extends Error {
  readonly status: number;
  constructor(status: number, message: string) {
    super(message);
    this.name = "GmiHttpError";
    this.status = status;
  }
}

export interface GmiCallOptions {
  fetch?: typeof fetch;
  timeoutMs?: number;
}

async function gmiFetch<T>(url: string, init: RequestInit, apiKey: string, options: GmiCallOptions): Promise<T> {
  const doFetch = options.fetch ?? fetch;
  const headers = new Headers(init.headers);
  headers.set("Authorization", `Bearer ${apiKey}`);
  headers.set("Accept", "application/json");
  if (init.body) headers.set("Content-Type", "application/json");
  let res: Response;
  try {
    res = await doFetch(url, {
      ...init,
      headers,
      cache: "no-store",
      signal: AbortSignal.timeout(options.timeoutMs ?? 15_000),
    });
  } catch (err) {
    const reason = err instanceof Error && err.name === "TimeoutError" ? "timed out" : "network error";
    throw new GmiHttpError(504, `GMI Cloud request ${reason}.`);
  }
  const raw = await res.text();
  if (!res.ok) {
    throw new GmiHttpError(res.status, `GMI Cloud returned HTTP ${res.status}: ${summarizeErrorBody(raw)}`);
  }
  try {
    return JSON.parse(raw) as T;
  } catch {
    throw new GmiHttpError(502, "GMI Cloud returned a non-JSON response.");
  }
}

function summarizeErrorBody(raw: string): string {
  try {
    const parsed = JSON.parse(raw) as { error?: unknown; message?: unknown; detail?: unknown };
    const detail = parsed.error ?? parsed.message ?? parsed.detail;
    if (typeof detail === "string") return detail.slice(0, 240);
    if (detail && typeof detail === "object" && "message" in detail) return String((detail as { message: unknown }).message).slice(0, 240);
  } catch {
    // fall through to the raw text
  }
  return raw.replace(/\s+/g, " ").slice(0, 240) || "empty body";
}

export function createChatCompletion(apiKey: string, body: ChatRequestBody, options: GmiCallOptions = {}) {
  return gmiFetch<ChatCompletionResponse>(
    GMI_CHAT_URL,
    { method: "POST", body: JSON.stringify(body) },
    apiKey,
    { timeoutMs: 25_000, ...options },
  );
}

export function submitMediaRequest(
  apiKey: string,
  body: VideoRequestBody | ImageRequestBody | TtsRequestBody,
  options: GmiCallOptions = {},
) {
  return gmiFetch<MediaRequest>(GMI_QUEUE_URL, { method: "POST", body: JSON.stringify(body) }, apiKey, {
    timeoutMs: 12_000,
    ...options,
  });
}

export function getMediaRequest(apiKey: string, requestId: string, options: GmiCallOptions = {}) {
  if (!isGmiRequestId(requestId)) {
    return Promise.reject(new GmiHttpError(400, "Invalid request id."));
  }
  return gmiFetch<MediaRequest>(`${GMI_QUEUE_URL}/${encodeURIComponent(requestId)}`, { method: "GET" }, apiKey, {
    timeoutMs: 8_000,
    ...options,
  });
}

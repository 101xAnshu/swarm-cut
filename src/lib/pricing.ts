/** GMI Cloud list prices used for every cost shown in the app. */
export const MODELS = {
  llm: "deepseek-ai/DeepSeek-V4.1-Flash",
  video: "wan3.0-video",
  image: "gemini-3.1-flash-image-preview",
  tts: "inworld-tts-2-flash",
} as const;

export const VIDEO_PRICE_PER_SEC: Readonly<Record<"480P" | "720P", number>> = {
  "480P": 0.05,
  "720P": 0.1,
};

export const IMAGE_PRICE_PER_IMAGE = 0.04;
export const TTS_PRICE_PER_MILLION_CHARS = 15;
export const CLIP_DURATION_SEC = 5;

/** Rounds to whole cents first, then to a clean float, so 0.1 * 5 reads as 0.5 and not 0.5000000000000001. */
export function roundUsd(value: number, digits = 4): number {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

export function videoCostUsd(resolution: "480P" | "720P", seconds = CLIP_DURATION_SEC): number {
  return roundUsd(VIDEO_PRICE_PER_SEC[resolution] * seconds);
}

export function ttsCostUsd(text: string): number {
  return roundUsd((text.length / 1_000_000) * TTS_PRICE_PER_MILLION_CHARS, 6);
}

export function formatUsd(value: number): string {
  if (value > 0 && value < 0.01) return `$${value.toFixed(4)}`;
  const cents = value * 100;
  if (Math.abs(cents - Math.round(cents)) > 1e-6) return `$${value.toFixed(3)}`;
  return `$${value.toFixed(2)}`;
}

export function formatCents(value: number): string {
  return value < 1 ? `${Math.round(value * 100)}¢` : formatUsd(value);
}

/** Handles both 0-10 and 0-100 critic score scales cleanly. */
export function criticScorePct(score: number): number {
  const pct = score > 10 ? score : score * 10;
  return Math.max(0, Math.min(100, pct));
}

export function formatCriticScore(score: number): string {
  return score > 10 ? `${Math.round(score)}/100` : score.toFixed(1);
}

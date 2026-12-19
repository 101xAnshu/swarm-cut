import { CLIP_DURATION_SEC, MODELS } from "@/lib/pricing";
import type { LiveResolution } from "@/types/live";

export const DEFAULT_NEGATIVE_PROMPT =
  "blurry, low resolution, distorted anatomy, extra limbs, warped faces, flicker, jitter, text, captions, subtitles, watermark, logo, jpeg artifacts";

export const MIN_LLM_MAX_TOKENS = 2048;
export const DEFAULT_VOICE_ID = "Alaric";

export interface ChatMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

export interface ChatRequestBody {
  model: string;
  messages: ChatMessage[];
  max_tokens: number;
  temperature: number;
}

export interface VideoRequestBody {
  model: typeof MODELS.video;
  payload: {
    prompt: string;
    negative_prompt: string;
    resolution: LiveResolution;
    ratio: "16:9";
    duration: number;
    prompt_extend: boolean;
    watermark: false;
  };
}

export interface ImageRequestBody {
  model: typeof MODELS.image;
  payload: {
    prompt: string;
  };
}

export interface TtsRequestBody {
  model: typeof MODELS.tts;
  payload: {
    text: string;
    voice_id: string;
    audio_encoding: "MP3";
    sample_rate_hertz: 44100;
    bit_rate: 128000;
  };
}

export function buildChatRequest(
  messages: ChatMessage[],
  options: { maxTokens?: number; temperature?: number } = {},
): ChatRequestBody {
  // DeepSeek-V4.1-Flash spends tokens on reasoning_content before it writes content.
  // A smaller budget can end the turn with an empty content field.
  const maxTokens = Math.max(MIN_LLM_MAX_TOKENS, Math.floor(options.maxTokens ?? MIN_LLM_MAX_TOKENS));
  return {
    model: MODELS.llm,
    messages,
    max_tokens: maxTokens,
    temperature: options.temperature ?? 0.9,
  };
}

export function buildVideoRequest(input: {
  prompt: string;
  resolution: LiveResolution;
  negativePrompt?: string;
  promptExtend?: boolean;
  durationSec?: number;
}): VideoRequestBody {
  return {
    model: MODELS.video,
    payload: {
      prompt: input.prompt,
      negative_prompt: input.negativePrompt ?? DEFAULT_NEGATIVE_PROMPT,
      resolution: input.resolution,
      ratio: "16:9",
      duration: input.durationSec ?? CLIP_DURATION_SEC,
      prompt_extend: input.promptExtend ?? false,
      watermark: false,
    },
  };
}

export function buildImageRequest(prompt: string): ImageRequestBody {
  return {
    model: MODELS.image,
    payload: { prompt },
  };
}

export function buildTtsRequest(text: string, voiceId: string = DEFAULT_VOICE_ID): TtsRequestBody {
  return {
    model: MODELS.tts,
    payload: {
      text,
      voice_id: voiceId,
      audio_encoding: "MP3",
      sample_rate_hertz: 44100,
      bit_rate: 128000,
    },
  };
}

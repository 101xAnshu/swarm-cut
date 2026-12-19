import { describe, expect, it } from "vitest";
import { buildChatRequest, buildImageRequest, buildTtsRequest, buildVideoRequest, MIN_LLM_MAX_TOKENS } from "@/lib/gmi/payloads";
import { formatUsd, ttsCostUsd, videoCostUsd } from "@/lib/pricing";

describe("GMI payload builders", () => {
  it("builds a wan3.0-video request with uppercase resolution and 16:9, 5s, no watermark", () => {
    const body = buildVideoRequest({ prompt: "a robot", resolution: "720P" });
    expect(body).toEqual({
      model: "wan3.0-video",
      payload: {
        prompt: "a robot",
        negative_prompt: expect.any(String),
        resolution: "720P",
        ratio: "16:9",
        duration: 5,
        prompt_extend: false,
        watermark: false,
      },
    });
    expect(buildVideoRequest({ prompt: "x", resolution: "480P", promptExtend: true }).payload).toMatchObject({ resolution: "480P", prompt_extend: true });
  });

  it("builds a gemini-3.1-flash-image-preview request", () => {
    expect(buildImageRequest("poster")).toEqual({
      model: "gemini-3.1-flash-image-preview",
      payload: { prompt: "poster" },
    });
  });

  it("builds an inworld-tts-2-flash request with the Alaric voice by default", () => {
    expect(buildTtsRequest("hello")).toEqual({
      model: "inworld-tts-2-flash",
      payload: { text: "hello", voice_id: "Alaric", audio_encoding: "MP3", sample_rate_hertz: 44100, bit_rate: 128000 },
    });
  });

  it("never lets the DeepSeek token budget drop below 2048", () => {
    const messages = [{ role: "user" as const, content: "hi" }];
    expect(buildChatRequest(messages).max_tokens).toBe(MIN_LLM_MAX_TOKENS);
    expect(buildChatRequest(messages, { maxTokens: 256 }).max_tokens).toBe(2048);
    expect(buildChatRequest(messages, { maxTokens: 4096 }).max_tokens).toBe(4096);
    expect(buildChatRequest(messages).model).toBe("deepseek-ai/DeepSeek-V4.1-Flash");
  });
});

describe("pricing", () => {
  it("matches GMI list prices", () => {
    expect(videoCostUsd("720P")).toBe(0.5);
    expect(videoCostUsd("480P")).toBe(0.25);
    expect(videoCostUsd("720P") * 10).toBe(5);
    expect(ttsCostUsd("x".repeat(1_000_000))).toBe(15);
  });

  it("formats prices without hiding fractional cents", () => {
    expect(formatUsd(5)).toBe("$5.00");
    expect(formatUsd(0.5)).toBe("$0.50");
    expect(formatUsd(0.085)).toBe("$0.085");
    expect(formatUsd(0.0024)).toBe("$0.0024");
  });
});

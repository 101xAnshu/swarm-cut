import { describe, expect, it } from "vitest";
import { GMI_CHAT_URL, GMI_QUEUE_URL, getMediaRequest, submitMediaRequest } from "@/lib/gmi/client";
import { startDuel } from "@/lib/gmi/duel";
import { audioUrlFromOutcome, normalizeStatus, thumbnailUrlFromOutcome, videoUrlFromOutcome } from "@/lib/gmi/outcome";
import { buildVideoRequest } from "@/lib/gmi/payloads";

type Call = { url: string; method: string; auth: string | null; body: unknown };

function fakeGmi(handler: (call: Call) => { status?: number; body: unknown }) {
  const calls: Call[] = [];
  const impl = (async (url: string, init: RequestInit = {}) => {
    const call: Call = {
      url,
      method: init.method ?? "GET",
      auth: new Headers(init.headers).get("authorization"),
      body: init.body ? JSON.parse(String(init.body)) : undefined,
    };
    calls.push(call);
    const { status = 200, body } = handler(call);
    return new Response(JSON.stringify(body), { status });
  }) as typeof fetch;
  return { calls, fetch: impl };
}

const uuid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

describe("GMI client", () => {
  it("POSTs request-queue jobs with bearer auth", async () => {
    const gmi = fakeGmi(() => ({ body: { request_id: uuid(1), status: "queued" } }));
    const res = await submitMediaRequest("key-123", buildVideoRequest({ prompt: "p", resolution: "720P" }), { fetch: gmi.fetch });
    expect(res.request_id).toBe(uuid(1));
    expect(gmi.calls[0]).toMatchObject({ url: GMI_QUEUE_URL, method: "POST", auth: "Bearer key-123" });
  });

  it("refuses to build a polling URL from anything but a UUID", async () => {
    const gmi = fakeGmi(() => ({ body: {} }));
    await expect(getMediaRequest("k", "../models", { fetch: gmi.fetch })).rejects.toThrow("Invalid request id");
    expect(gmi.calls).toHaveLength(0);
    await getMediaRequest("k", uuid(2), { fetch: gmi.fetch });
    expect(gmi.calls[0]!.url).toBe(`${GMI_QUEUE_URL}/${uuid(2)}`);
  });

  it("surfaces HTTP errors without leaking the key", async () => {
    const gmi = fakeGmi(() => ({ status: 401, body: { error: "invalid token" } }));
    const err = await getMediaRequest("secret-key-value", uuid(3), { fetch: gmi.fetch }).catch((e: Error) => e);
    expect(String(err)).toContain("401");
    expect(String(err)).not.toContain("secret-key-value");
  });
});

describe("outcome parsing", () => {
  it("reads video, thumbnail and audio urls", () => {
    expect(videoUrlFromOutcome({ media_urls: [{ url: "https://s/v.mp4" }], thumbnail_image_url: "https://s/t.jpg" })).toBe("https://s/v.mp4");
    expect(thumbnailUrlFromOutcome({ thumbnail_image_url: "https://s/t.jpg" })).toBe("https://s/t.jpg");
    expect(audioUrlFromOutcome({ audio_url: "https://s/a.mp3", media_urls: [{ url: "https://s/other" }] })).toBe("https://s/a.mp3");
    expect(audioUrlFromOutcome({ media_urls: [{ url: "https://s/a2.mp3" }] })).toBe("https://s/a2.mp3");
    expect(videoUrlFromOutcome(null)).toBeNull();
  });

  it("normalizes statuses", () => {
    expect(normalizeStatus("success")).toBe("success");
    expect(normalizeStatus("finished")).toBe("success");
    expect(normalizeStatus("dispatched")).toBe("processing");
    expect(normalizeStatus("cancelled")).toBe("failed");
    expect(normalizeStatus("queued")).toBe("queued");
    expect(normalizeStatus(undefined)).toBe("queued");
  });
});

describe("startDuel", () => {
  const script = {
    directors: [
      { name: "Mara", lensStyle: "Anamorphic", prompt: "Director one prompt with plenty of cinematic detail and motion." },
      { name: "Jun", lensStyle: "Handheld", prompt: "Director two prompt with a completely different visual approach." },
    ],
    leadIndex: 1,
    narration: "One brief. Three takes. You decide.",
  };

  it("writes scripts with DeepSeek, submits 1 solo + 2 swarm 480P takes and narration, and prices them", async () => {
    let n = 10;
    const gmi = fakeGmi((call) => {
      if (call.url === GMI_CHAT_URL) {
        return { body: { choices: [{ message: { reasoning_content: "Let me think about two directors...", content: JSON.stringify(script) } }] } };
      }
      const model = (call.body as { model: string }).model;
      if (model === "inworld-tts-2-flash") return { body: { request_id: uuid(99), status: "success", outcome: { audio_url: "https://s/n.mp3" } } };
      return { body: { request_id: uuid(n++), status: "queued" } };
    });

    const duel = await startDuel({ apiKey: "k", brief: "A whale sings to a lighthouse", resolution: "480P", options: { fetch: gmi.fetch } });

    const chat = gmi.calls.find((c) => c.url === GMI_CHAT_URL)!;
    expect((chat.body as { max_tokens: number }).max_tokens).toBeGreaterThanOrEqual(2048);
    const videos = gmi.calls.filter((c) => (c.body as { model?: string })?.model === "wan3.0-video");
    expect(videos).toHaveLength(3);
    expect(videos.map((v) => (v.body as { payload: { prompt: string; resolution: string } }).payload)).toEqual([
      expect.objectContaining({ prompt: "A whale sings to a lighthouse", resolution: "480P" }),
      expect.objectContaining({ prompt: script.directors[0]!.prompt, resolution: "480P" }),
      expect.objectContaining({ prompt: script.directors[1]!.prompt, resolution: "480P" }),
    ]);
    expect(duel.scriptSource).toBe("deepseek");
    expect(duel.soloRequestId).toBe(uuid(10));
    expect(duel.swarmRequestIds).toHaveLength(2);
    expect(duel.leadIndex).toBe(1);
    expect(duel.narrationUrl).toBe("https://s/n.mp3");
    expect(duel.costSolo).toBe(0.25);
    expect(duel.costSwarm).toBe(0.5);
    expect(duel.costTotal).toBeCloseTo(0.75, 2);
  });

  it("falls back to template directors when DeepSeek is unavailable", async () => {
    let n = 20;
    const gmi = fakeGmi((call) => (call.url === GMI_CHAT_URL ? { status: 503, body: { error: "busy" } } : { body: { request_id: uuid(n++), status: "queued" } }));
    const duel = await startDuel({ apiKey: "k", brief: "A cat astronaut plants a flag", resolution: "720P", options: { fetch: gmi.fetch } });
    expect(duel.scriptSource).toBe("fallback");
    expect(duel.costSolo + duel.costSwarm).toBe(1.5);
    expect(duel.narrationRequestId).not.toBeNull();
  });

  it("raises an auth error when GMI rejects the key", async () => {
    const gmi = fakeGmi(() => ({ status: 401, body: { error: "unauthorized" } }));
    await expect(startDuel({ apiKey: "bad", brief: "A cat astronaut plants a flag", resolution: "720P", options: { fetch: gmi.fetch } })).rejects.toMatchObject({
      code: "gmi_auth",
      status: 401,
    });
  });
});

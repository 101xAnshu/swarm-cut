import type { ChatCompletionResponse } from "./client";

export interface DirectorScript {
  directors: Array<{ name: string; lensStyle: string; prompt: string }>;
  leadIndex: number;
  narration: string;
}

export const DIRECTOR_COUNT = 2;

export function buildDirectorMessages(brief: string, directorCount = DIRECTOR_COUNT) {
  return [
    {
      role: "system" as const,
      content: [
        "You are the casting desk for a film swarm. For a one-line brief you hire distinct directors and write each one's shot prompt for a 5-second, 16:9 text-to-video model.",
        "Each prompt must be a single continuous shot: subject, action, camera move, lens, lighting, color grade, mood. 45-90 words. No dialogue, no on-screen text, no logos, no real people.",
        "Make the directors genuinely different in visual approach.",
        "Also write a narration line of 18-35 words that a trailer narrator reads over the clip.",
        "Reply with JSON only, no markdown, in exactly this shape:",
        `{"directors":[{"name":"string","lensStyle":"string, under 6 words","prompt":"string"}],"leadIndex":0,"narration":"string"}`,
        `Return exactly ${directorCount} directors. leadIndex is the zero-based index of the prompt you expect to render best.`,
      ].join("\n"),
    },
    { role: "user" as const, content: `Brief: ${brief}` },
  ];
}

/** Finds the first balanced JSON object in free text (markdown fences, prose and all) and parses it. */
export function extractJsonObject(text: string | null | undefined): unknown {
  if (!text) return null;
  const cleaned = text.replace(/```(?:json)?/gi, "");
  for (let start = cleaned.indexOf("{"); start !== -1; start = cleaned.indexOf("{", start + 1)) {
    const end = findObjectEnd(cleaned, start);
    if (end === -1) continue;
    try {
      return JSON.parse(cleaned.slice(start, end + 1));
    } catch {
      // try the next opening brace
    }
  }
  return null;
}

function findObjectEnd(text: string, start: number): number {
  let depth = 0;
  let inString = false;
  let escaped = false;
  for (let i = start; i < text.length; i++) {
    const ch = text[i];
    if (inString) {
      if (escaped) escaped = false;
      else if (ch === "\\") escaped = true;
      else if (ch === '"') inString = false;
      continue;
    }
    if (ch === '"') inString = true;
    else if (ch === "{") depth++;
    else if (ch === "}") {
      depth--;
      if (depth === 0) return i;
    }
  }
  return -1;
}

function clean(value: unknown, max: number): string | null {
  if (typeof value !== "string") return null;
  const v = value.replace(/\s+/g, " ").trim();
  if (!v) return null;
  return v.length > max ? `${v.slice(0, max - 1).trimEnd()}…` : v;
}

export function coerceDirectorScript(value: unknown, directorCount = DIRECTOR_COUNT): DirectorScript | null {
  if (!value || typeof value !== "object") return null;
  const obj = value as { directors?: unknown; leadIndex?: unknown; narration?: unknown };
  if (!Array.isArray(obj.directors)) return null;
  const directors: DirectorScript["directors"] = [];
  for (const d of obj.directors) {
    if (!d || typeof d !== "object") continue;
    const rec = d as Record<string, unknown>;
    const prompt = clean(rec.prompt, 1200);
    if (!prompt || prompt.length < 20) continue;
    directors.push({
      name: clean(rec.name, 40) ?? `Director ${directors.length + 1}`,
      lensStyle: clean(rec.lensStyle ?? rec.lens_style, 48) ?? "Cinematic",
      prompt,
    });
    if (directors.length === directorCount) break;
  }
  if (directors.length < directorCount) return null;
  const lead = Number(obj.leadIndex);
  const leadIndex = Number.isInteger(lead) && lead >= 0 && lead < directorCount ? lead : 0;
  const narration = clean(obj.narration, 320);
  if (!narration) return null;
  return { directors, leadIndex, narration };
}

/**
 * Reads a DeepSeek-V4.1-Flash completion. The answer belongs in `message.content`; the model's
 * `reasoning_content` comes first and is only consulted when content is empty or unusable
 * (for example when the token budget ran out mid-answer).
 */
export function parseDirectorCompletion(response: ChatCompletionResponse, directorCount = DIRECTOR_COUNT): DirectorScript | null {
  const message = response.choices?.[0]?.message;
  if (!message) return null;
  const fromContent = coerceDirectorScript(extractJsonObject(message.content), directorCount);
  if (fromContent) return fromContent;
  const reasoning = message.reasoning_content ?? "";
  const last = [...reasoning.matchAll(/\{\s*"directors"/g)].at(-1);
  if (last?.index === undefined) return null;
  return coerceDirectorScript(extractJsonObject(reasoning.slice(last.index)), directorCount);
}

const FALLBACK_DIRECTORS = [
  {
    name: "Mara Okafor",
    lensStyle: "Anamorphic dusk epic",
    build: (b: string) =>
      `${b}. Slow anamorphic dolly-in at golden hour, 40mm lens, shallow depth of field, warm tungsten key light with teal shadows, drifting dust in the air, gentle film grain, sweeping orchestral mood, one continuous shot.`,
  },
  {
    name: "Jun Ishikawa",
    lensStyle: "Handheld neon intimacy",
    build: (b: string) =>
      `${b}. Intimate handheld close-up that pulls back to a wide reveal, 24mm lens, rain-slick reflections, saturated neon practicals, soft haze, crisp detail on textures, playful energy, one continuous shot.`,
  },
  {
    name: "Elena Varga",
    lensStyle: "Locked-off storybook",
    build: (b: string) =>
      `${b}. Locked-off symmetrical wide frame, 35mm lens, pastel storybook palette, soft diffused daylight, miniature-like detail, subtle parallax, whimsical tone, one continuous shot.`,
  },
];

export function fallbackDirectorScript(brief: string, directorCount = DIRECTOR_COUNT): DirectorScript {
  const base = brief.replace(/[.!?]+$/, "");
  return {
    directors: FALLBACK_DIRECTORS.slice(0, directorCount).map((d) => ({ name: d.name, lensStyle: d.lensStyle, prompt: d.build(base) })),
    leadIndex: 0,
    narration: `In a world of one-line ideas, one brief dared to become a film: ${base.toLowerCase()}.`,
  };
}

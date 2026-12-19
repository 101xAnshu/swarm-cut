import { describe, expect, it } from "vitest";
import { coerceDirectorScript, extractJsonObject, fallbackDirectorScript, parseDirectorCompletion } from "@/lib/gmi/parse";

const script = {
  directors: [
    { name: "Mara", lensStyle: "Anamorphic dusk", prompt: "A tiny robot reaches for a giant switch on the moon, slow dolly-in, 40mm, warm light." },
    { name: "Jun", lensStyle: "Handheld neon", prompt: "Handheld close-up of a robot hand flicking a lunar switch, neon rim light, rain haze." },
  ],
  leadIndex: 1,
  narration: "Every night someone has to turn out the lights.",
};

describe("extractJsonObject", () => {
  it("parses plain JSON, fenced JSON, and JSON wrapped in prose", () => {
    expect(extractJsonObject('{"a":1}')).toEqual({ a: 1 });
    expect(extractJsonObject('```json\n{"a":{"b":"}"}}\n```')).toEqual({ a: { b: "}" } });
    expect(extractJsonObject('Sure! Here it is: {"a":[1,2]} hope that helps')).toEqual({ a: [1, 2] });
  });

  it("skips broken objects and returns null when nothing parses", () => {
    expect(extractJsonObject('{not json} then {"ok":true}')).toEqual({ ok: true });
    expect(extractJsonObject("no braces")).toBeNull();
    expect(extractJsonObject("")).toBeNull();
    expect(extractJsonObject(null)).toBeNull();
  });
});

describe("parseDirectorCompletion", () => {
  it("reads content and ignores reasoning_content when content is valid", () => {
    const parsed = parseDirectorCompletion({
      choices: [{ message: { reasoning_content: 'thinking... {"directors": []}', content: JSON.stringify(script) } }],
    });
    expect(parsed?.directors).toHaveLength(2);
    expect(parsed?.leadIndex).toBe(1);
    expect(parsed?.narration).toBe(script.narration);
  });

  it("falls back to the last JSON block in reasoning_content when content is empty", () => {
    const parsed = parseDirectorCompletion({
      choices: [{ message: { reasoning_content: `draft {"directors": [] } final: ${JSON.stringify(script)}`, content: "" }, finish_reason: "length" }],
    });
    expect(parsed?.directors[0]?.name).toBe("Mara");
  });

  it("returns null for missing choices or unusable answers", () => {
    expect(parseDirectorCompletion({})).toBeNull();
    expect(parseDirectorCompletion({ choices: [{ message: { content: '{"directors":[{"prompt":"short"}],"narration":"x"}' } }] })).toBeNull();
  });
});

describe("coerceDirectorScript", () => {
  it("clamps leadIndex, accepts lens_style, and trims to the director count", () => {
    const parsed = coerceDirectorScript({
      directors: [...script.directors, { name: "Extra", lens_style: "x", prompt: "A third prompt that is long enough to be accepted here." }],
      leadIndex: 7,
      narration: "n",
    });
    expect(parsed?.directors).toHaveLength(2);
    expect(parsed?.leadIndex).toBe(0);
  });

  it("produces usable fallback scripts", () => {
    const fb = fallbackDirectorScript("A whale sings to a lighthouse.");
    expect(fb.directors).toHaveLength(2);
    expect(fb.directors[0]!.prompt.startsWith("A whale sings to a lighthouse.")).toBe(true);
    expect(coerceDirectorScript(fb)).not.toBeNull();
  });
});

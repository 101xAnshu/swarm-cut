import { describe, expect, it } from "vitest";
import { isGmiRequestId, parseRequestIds, sanitizeApiKey, validateBrief } from "@/lib/validation";

const ID = "3f2b6c1e-8a4d-4e7b-9c0f-1a2b3c4d5e6f";

describe("request id validation (SSRF guard)", () => {
  it("accepts UUIDs only", () => {
    expect(isGmiRequestId(ID)).toBe(true);
    expect(isGmiRequestId(ID.toUpperCase())).toBe(true);
    for (const bad of ["", "abc", `${ID}/../../models`, `${ID}?x=1`, "https://evil.example", `../${ID}`, 42, null]) {
      expect(isGmiRequestId(bad)).toBe(false);
    }
  });

  it("parses, dedupes, lowercases and caps id lists", () => {
    expect(parseRequestIds(`${ID}, ${ID.toUpperCase()}`)).toEqual({ ok: true, ids: [ID] });
    expect(parseRequestIds(null).ok).toBe(false);
    expect(parseRequestIds(`${ID},nope`).ok).toBe(false);
    const many = Array.from({ length: 7 }, (_, i) => ID.replace(/.$/, String(i))).join(",");
    expect(parseRequestIds(many).ok).toBe(false);
  });
});

describe("validateBrief", () => {
  it("normalizes whitespace and enforces 8-140 chars", () => {
    expect(validateBrief("  A   robot\nturns off the moon ")).toEqual({ ok: true, brief: "A robot turns off the moon" });
    expect(validateBrief("short").ok).toBe(false);
    expect(validateBrief("x".repeat(141)).ok).toBe(false);
    expect(validateBrief(123).ok).toBe(false);
  });

  it("blocks links and unsafe themes without tripping on substrings", () => {
    expect(validateBrief("Watch https://example.com now please").ok).toBe(false);
    expect(validateBrief("A nude figure walks the beach").ok).toBe(false);
    expect(validateBrief("A gore filled battle scene").ok).toBe(false);
    expect(validateBrief("A sextant guides a ship through Sussex fog").ok).toBe(true);
  });
});

describe("sanitizeApiKey", () => {
  it("accepts token-like keys and rejects junk", () => {
    expect(sanitizeApiKey("  eyJhbGciOiJIUzI1NiJ9.abc-def_ghi  ")).toBe("eyJhbGciOiJIUzI1NiJ9.abc-def_ghi");
    expect(sanitizeApiKey("short")).toBeNull();
    expect(sanitizeApiKey("has spaces in the middle of it")).toBeNull();
    expect(sanitizeApiKey("line\nbreak-injection-attempt")).toBeNull();
    expect(sanitizeApiKey(null)).toBeNull();
  });
});

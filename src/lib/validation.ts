const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** GMI request-queue IDs are UUIDs. Anything else is rejected before it can reach an upstream URL. */
export function isGmiRequestId(value: unknown): value is string {
  return typeof value === "string" && UUID_RE.test(value);
}

export function parseRequestIds(raw: string | null, max = 6): { ok: true; ids: string[] } | { ok: false; error: string } {
  if (!raw) return { ok: false, error: "Missing ids query parameter." };
  const ids = [...new Set(raw.split(",").map((s) => s.trim().toLowerCase()).filter(Boolean))];
  if (ids.length === 0) return { ok: false, error: "No request ids supplied." };
  if (ids.length > max) return { ok: false, error: `At most ${max} request ids per call.` };
  const bad = ids.find((id) => !isGmiRequestId(id));
  if (bad !== undefined) return { ok: false, error: "Request ids must be UUIDs." };
  return { ok: true, ids };
}

export const BRIEF_MIN = 8;
export const BRIEF_MAX = 140;

const BLOCKED_TERMS = [
  "nude",
  "naked",
  "nsfw",
  "porn",
  "sex",
  "sexual",
  "erotic",
  "fetish",
  "gore",
  "beheading",
  "dismember",
  "suicide",
  "self-harm",
  "rape",
  "terrorist",
  "bomb making",
  "school shooting",
  "massacre",
  "nazi",
  "swastika",
  "child abuse",
  "underage",
  "deepfake",
];

const BLOCKED_RE = new RegExp(`\\b(${BLOCKED_TERMS.map((t) => t.replace(/[-/\\^$*+?.()|[\]{}]/g, "\\$&")).join("|")})s?\\b`, "i");

export type BriefCheck = { ok: true; brief: string } | { ok: false; error: string };

export function validateBrief(input: unknown): BriefCheck {
  if (typeof input !== "string") return { ok: false, error: "Brief must be text." };
  const brief = input.replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim();
  if (brief.length < BRIEF_MIN) return { ok: false, error: `Brief needs at least ${BRIEF_MIN} characters.` };
  if (brief.length > BRIEF_MAX) return { ok: false, error: `Brief must be ${BRIEF_MAX} characters or fewer.` };
  if (/https?:\/\/|www\./i.test(brief)) return { ok: false, error: "Links are not allowed in a brief." };
  if (BLOCKED_RE.test(brief)) return { ok: false, error: "That brief is outside what this screening room will render." };
  return { ok: true, brief };
}

/** Accepts a user-supplied GMI key only if it looks like a token. The value is never logged. */
export function sanitizeApiKey(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const key = raw.trim();
  if (key.length < 16 || key.length > 4096) return null;
  if (!/^[A-Za-z0-9._\-~+/=]+$/.test(key)) return null;
  return key;
}

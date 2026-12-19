type Kind = "session" | "local";

function store(kind: Kind): Storage | null {
  try {
    return kind === "session" ? window.sessionStorage : window.localStorage;
  } catch {
    return null;
  }
}

export function readJson<T>(kind: Kind, key: string, fallback: T): T {
  const raw = store(kind)?.getItem(key);
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function writeJson(kind: Kind, key: string, value: unknown): void {
  try {
    store(kind)?.setItem(key, JSON.stringify(value));
  } catch {
    // storage full or blocked; the session simply will not persist
  }
}

export function removeKey(kind: Kind, key: string): void {
  try {
    store(kind)?.removeItem(key);
  } catch {
    // ignore
  }
}

/**
 * Minimal counter store. Upstash Redis (REST) when UPSTASH_REDIS_REST_URL and
 * UPSTASH_REDIS_REST_TOKEN are set, otherwise a per-process in-memory map.
 */
export interface KvStore {
  readonly kind: "redis" | "memory";
  get(key: string): Promise<number | null>;
  mget(keys: string[]): Promise<Array<number | null>>;
  incr(key: string, ttlSec?: number): Promise<number>;
  decr(key: string): Promise<number>;
  setNx(key: string, ttlSec: number): Promise<boolean>;
  ttl(key: string): Promise<number>;
  del(key: string): Promise<void>;
}

type Entry = { value: number; expiresAt: number | null };

export class MemoryKv implements KvStore {
  readonly kind = "memory" as const;
  private readonly map = new Map<string, Entry>();
  constructor(private readonly now: () => number = Date.now) {}

  private live(key: string): Entry | undefined {
    const e = this.map.get(key);
    if (!e) return undefined;
    if (e.expiresAt !== null && e.expiresAt <= this.now()) {
      this.map.delete(key);
      return undefined;
    }
    return e;
  }

  async get(key: string) {
    return this.live(key)?.value ?? null;
  }

  async mget(keys: string[]) {
    return keys.map((k) => this.live(k)?.value ?? null);
  }

  async incr(key: string, ttlSec?: number) {
    const e = this.live(key);
    if (e) {
      e.value += 1;
      return e.value;
    }
    this.map.set(key, { value: 1, expiresAt: ttlSec ? this.now() + ttlSec * 1000 : null });
    return 1;
  }

  async decr(key: string) {
    const e = this.live(key);
    if (e) {
      e.value -= 1;
      return e.value;
    }
    this.map.set(key, { value: -1, expiresAt: null });
    return -1;
  }

  async setNx(key: string, ttlSec: number) {
    if (this.live(key)) return false;
    this.map.set(key, { value: 1, expiresAt: this.now() + ttlSec * 1000 });
    return true;
  }

  async ttl(key: string) {
    const e = this.live(key);
    if (!e) return -2;
    if (e.expiresAt === null) return -1;
    return Math.max(0, Math.ceil((e.expiresAt - this.now()) / 1000));
  }

  async del(key: string) {
    this.map.delete(key);
  }
}

type Command = Array<string | number>;

export class UpstashKv implements KvStore {
  readonly kind = "redis" as const;
  constructor(
    private readonly url: string,
    private readonly token: string,
    private readonly doFetch: typeof fetch = fetch,
  ) {}

  private async pipeline(commands: Command[]): Promise<unknown[]> {
    const res = await this.doFetch(`${this.url.replace(/\/+$/, "")}/pipeline`, {
      method: "POST",
      headers: { Authorization: `Bearer ${this.token}`, "Content-Type": "application/json" },
      body: JSON.stringify(commands),
      cache: "no-store",
      signal: AbortSignal.timeout(4_000),
    });
    if (!res.ok) throw new Error(`Upstash returned HTTP ${res.status}`);
    const rows = (await res.json()) as Array<{ result?: unknown; error?: string }>;
    return rows.map((row) => {
      if (row.error) throw new Error(`Upstash error: ${row.error}`);
      return row.result;
    });
  }

  private static num(value: unknown): number | null {
    if (value === null || value === undefined) return null;
    const n = Number(value);
    return Number.isFinite(n) ? n : null;
  }

  async get(key: string) {
    const [v] = await this.pipeline([["GET", key]]);
    return UpstashKv.num(v);
  }

  async mget(keys: string[]) {
    if (keys.length === 0) return [];
    const [v] = await this.pipeline([["MGET", ...keys]]);
    return Array.isArray(v) ? v.map(UpstashKv.num) : keys.map(() => null);
  }

  async incr(key: string, ttlSec?: number) {
    if (ttlSec) {
      const [, v] = await this.pipeline([
        ["SET", key, 0, "EX", ttlSec, "NX"],
        ["INCR", key],
      ]);
      return UpstashKv.num(v) ?? 0;
    }
    const [v] = await this.pipeline([["INCR", key]]);
    return UpstashKv.num(v) ?? 0;
  }

  async decr(key: string) {
    const [v] = await this.pipeline([["DECR", key]]);
    return UpstashKv.num(v) ?? 0;
  }

  async setNx(key: string, ttlSec: number) {
    const [v] = await this.pipeline([["SET", key, 1, "EX", ttlSec, "NX"]]);
    return v === "OK";
  }

  async ttl(key: string) {
    const [v] = await this.pipeline([["TTL", key]]);
    return UpstashKv.num(v) ?? -2;
  }

  async del(key: string) {
    await this.pipeline([["DEL", key]]);
  }
}

const globalStore = globalThis as unknown as { __swarmCutKv?: KvStore };

export function getKv(env: NodeJS.ProcessEnv = process.env): KvStore {
  if (globalStore.__swarmCutKv) return globalStore.__swarmCutKv;
  const url = env.UPSTASH_REDIS_REST_URL?.trim();
  const token = env.UPSTASH_REDIS_REST_TOKEN?.trim();
  const store: KvStore = url && token ? new UpstashKv(url, token) : new MemoryKv();
  globalStore.__swarmCutKv = store;
  return store;
}

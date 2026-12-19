import { describe, expect, it } from "vitest";
import {
  acquireIpLock,
  clientIp,
  fixedWindowLimit,
  hashIp,
  readLiveConfig,
  refundSponsoredRun,
  releaseIpLock,
  remainingSponsoredRuns,
  reserveSponsoredRun,
} from "@/lib/limits";
import { MemoryKv, UpstashKv } from "@/lib/store/kv";
import { recordVote, readStats } from "@/lib/votes";

function clock(start = 1_000_000) {
  let t = start;
  return { now: () => t, advance: (ms: number) => (t += ms) };
}

describe("sponsored spend cap", () => {
  it("never hands out more runs than the cap, even under concurrency", async () => {
    const kv = new MemoryKv();
    const results = await Promise.all(Array.from({ length: 25 }, () => reserveSponsoredRun(kv, 10)));
    expect(results.filter((r) => r.ok)).toHaveLength(10);
    expect(await remainingSponsoredRuns(kv, 10)).toBe(0);
    expect(await kv.get("swarmcut:sponsored:runs")).toBe(10);
  });

  it("refunds a run that never reached GMI and never goes below zero", async () => {
    const kv = new MemoryKv();
    await reserveSponsoredRun(kv, 2);
    await refundSponsoredRun(kv);
    await refundSponsoredRun(kv);
    expect(await kv.get("swarmcut:sponsored:runs")).toBe(0);
    expect(await remainingSponsoredRuns(kv, 2)).toBe(2);
  });
});

describe("per-IP cooldown", () => {
  it("allows one sponsored run per IP per window", async () => {
    const c = clock();
    const kv = new MemoryKv(c.now);
    expect(await acquireIpLock(kv, "ip1", 600)).toEqual({ ok: true });
    expect(await acquireIpLock(kv, "ip1", 600)).toEqual({ ok: false, retryAfterSec: 600 });
    expect((await acquireIpLock(kv, "ip2", 600)).ok).toBe(true);
    c.advance(599_000);
    expect(await acquireIpLock(kv, "ip1", 600)).toEqual({ ok: false, retryAfterSec: 1 });
    c.advance(1_000);
    expect((await acquireIpLock(kv, "ip1", 600)).ok).toBe(true);
    await releaseIpLock(kv, "ip1");
    expect((await acquireIpLock(kv, "ip1", 600)).ok).toBe(true);
  });

  it("fixed window limiter resets after the window", async () => {
    const c = clock();
    const kv = new MemoryKv(c.now);
    for (let i = 0; i < 3; i++) expect((await fixedWindowLimit(kv, "poll", "ip", 3, 60)).ok).toBe(true);
    expect(await fixedWindowLimit(kv, "poll", "ip", 3, 60)).toEqual({ ok: false, retryAfterSec: 60 });
    c.advance(60_000);
    expect((await fixedWindowLimit(kv, "poll", "ip", 3, 60)).ok).toBe(true);
  });
});

describe("live config", () => {
  it("defaults to 10 runs and reads the kill switch", () => {
    expect(readLiveConfig({ GMI_API_KEY: "k" }, "memory")).toMatchObject({ liveEnabled: true, maxSponsoredRuns: 10, sponsoredAllowed: true });
    expect(readLiveConfig({ GMI_API_KEY: "k", LIVE_CHALLENGER_ENABLED: "false" }, "memory").sponsoredAllowed).toBe(false);
    expect(readLiveConfig({ GMI_API_KEY: "k", MAX_SPONSORED_RUNS: "3" }, "redis").maxSponsoredRuns).toBe(3);
    expect(readLiveConfig({}, "redis").sponsoredAllowed).toBe(false);
  });

  it("refuses sponsored runs on Vercel without a shared counter unless explicitly allowed", () => {
    const env = { GMI_API_KEY: "k", VERCEL: "1" };
    expect(readLiveConfig(env, "memory").sponsoredAllowed).toBe(false);
    expect(readLiveConfig(env, "redis").sponsoredAllowed).toBe(true);
    expect(readLiveConfig({ ...env, ALLOW_IN_MEMORY_SPEND_CAP: "true" }, "memory").sponsoredAllowed).toBe(true);
  });
});

describe("client ip + hashing", () => {
  it("takes the first forwarded address and never stores it raw", () => {
    expect(clientIp(new Headers({ "x-forwarded-for": "1.2.3.4, 10.0.0.1" }))).toBe("1.2.3.4");
    expect(clientIp(new Headers({ "x-real-ip": "5.6.7.8" }))).toBe("5.6.7.8");
    expect(clientIp(new Headers())).toBe("unknown");
    const h = hashIp("1.2.3.4", "salt");
    expect(h).toMatch(/^[0-9a-f]{32}$/);
    expect(h).not.toContain("1.2.3.4");
  });
});

describe("votes", () => {
  it("counts one vote per visitor per challenge and computes accuracy", async () => {
    const kv = new MemoryKv();
    expect((await recordVote(kv, "moon", "a", true)).counted).toBe(true);
    expect((await recordVote(kv, "moon", "a", false)).counted).toBe(false);
    await recordVote(kv, "moon", "b", false);
    const res = await recordVote(kv, "moon", "c", true);
    expect(res.stats).toEqual({ challengeId: "moon", totalVotes: 3, swarmCorrectVotes: 2, accuracyPct: 66.7 });
    const [empty] = await readStats(kv, ["ramen"]);
    expect(empty).toEqual({ challengeId: "ramen", totalVotes: 0, swarmCorrectVotes: 0, accuracyPct: null });
  });
});

describe("UpstashKv", () => {
  it("speaks the Upstash REST pipeline protocol", async () => {
    const calls: Array<{ url: string; body: unknown; auth: string | null }> = [];
    const fakeFetch = (async (url: string, init: RequestInit) => {
      const body = JSON.parse(String(init.body)) as unknown[][];
      calls.push({ url, body, auth: new Headers(init.headers).get("authorization") });
      const results = body.map((cmd) => ({ result: cmd[0] === "SET" ? "OK" : 1 }));
      return new Response(JSON.stringify(results), { status: 200 });
    }) as typeof fetch;
    const kv = new UpstashKv("https://example.upstash.io/", "tok", fakeFetch);
    expect(await kv.incr("k", 60)).toBe(1);
    expect(await kv.setNx("lock", 600)).toBe(true);
    expect(calls[0]).toEqual({ url: "https://example.upstash.io/pipeline", auth: "Bearer tok", body: [["SET", "k", 0, "EX", 60, "NX"], ["INCR", "k"]] });
    expect(calls[1]!.body).toEqual([["SET", "lock", 1, "EX", 600, "NX"]]);
  });
});

import { describe, expect, it } from "vitest";
import { catalog, normalizeCatalog, winnerTake } from "@/lib/catalog";
import raw from "@/data/challenges.json";
import type { ChallengesCatalog } from "@/types/swarm";

describe("challenges catalog", () => {
  it("matches the shared contract", () => {
    expect(catalog.currency).toBe("USD");
    expect(catalog.challenges.length).toBeGreaterThan(0);
    for (const c of catalog.challenges) {
      expect(c.model).toBe("wan3.0-video");
      expect(["A", "B"]).toContain(c.defaultSwarmSide);
      expect(c.swarmTakes.length).toBeGreaterThan(0);
      expect(c.swarmTakes.some((t) => t.id === c.swarmWinnerId)).toBe(true);
      expect(c.swarmTakes.filter((t) => t.isWinner)).toHaveLength(1);
      for (const t of [c.soloTake, ...c.swarmTakes]) {
        expect(t.resolution).toBe("720P");
        expect(typeof t.videoUrl).toBe("string");
        expect(typeof t.criticScore).toBe("number");
      }
      expect(winnerTake(c).id).toBe(c.swarmWinnerId);
    }
  });

  it("repairs a missing or stale winner id", () => {
    const copy = structuredClone(raw) as ChallengesCatalog;
    const c = copy.challenges[0]!;
    c.swarmWinnerId = "does-not-exist";
    c.swarmTakes.forEach((t, i) => (t.isWinner = i === 3));
    const fixed = normalizeCatalog(copy).challenges[0]!;
    expect(fixed.swarmWinnerId).toBe(c.swarmTakes[3]!.id);
    expect(fixed.swarmTakes.filter((t) => t.isWinner)).toHaveLength(1);
  });
});

import raw from "@/data/challenges.json";
import type { Challenge, ChallengesCatalog, DirectorTake } from "@/types/swarm";

function normalizeTake(take: DirectorTake, winnerId?: string): DirectorTake {
  return {
    ...take,
    thumbnailUrl: take.thumbnailUrl ?? "",
    videoUrl: take.videoUrl ?? "",
    criticNote: take.criticNote ?? "",
    isWinner: winnerId ? take.id === winnerId : take.isWinner,
  };
}

/** Tolerates small gaps in a freshly generated catalog (missing winner flags, unsorted takes). */
export function normalizeCatalog(input: ChallengesCatalog): ChallengesCatalog {
  return {
    ...input,
    challenges: input.challenges.map((c): Challenge => {
      const flagged = c.swarmTakes.find((t) => t.isWinner)?.id;
      const winnerId = c.swarmTakes.some((t) => t.id === c.swarmWinnerId) ? c.swarmWinnerId : (flagged ?? c.swarmTakes[0]?.id ?? "");
      return {
        ...c,
        defaultSwarmSide: c.defaultSwarmSide === "A" ? "A" : "B",
        soloTake: normalizeTake(c.soloTake),
        swarmWinnerId: winnerId,
        swarmTakes: c.swarmTakes.map((t) => normalizeTake(t, winnerId)),
      };
    }),
  };
}

export const catalog: ChallengesCatalog = normalizeCatalog(raw as ChallengesCatalog);

export function findChallenge(id: string): Challenge | undefined {
  return catalog.challenges.find((c) => c.id === id || c.slug === id);
}

export function winnerTake(c: Challenge): DirectorTake {
  return c.swarmTakes.find((t) => t.id === c.swarmWinnerId) ?? c.swarmTakes[0] ?? c.soloTake;
}

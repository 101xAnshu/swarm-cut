import type { KvStore } from "@/lib/store/kv";
import { KEYS } from "@/lib/limits";
import type { VoteStats } from "@/types/live";

export function toStats(challengeId: string, total: number | null, correct: number | null): VoteStats {
  const totalVotes = Math.max(0, total ?? 0);
  const swarmCorrectVotes = Math.min(totalVotes, Math.max(0, correct ?? 0));
  return {
    challengeId,
    totalVotes,
    swarmCorrectVotes,
    accuracyPct: totalVotes > 0 ? Math.round((swarmCorrectVotes / totalVotes) * 1000) / 10 : null,
  };
}

export async function readStats(kv: KvStore, challengeIds: string[]): Promise<VoteStats[]> {
  const keys = challengeIds.flatMap((id) => [KEYS.votesTotal(id), KEYS.votesCorrect(id)]);
  const values = await kv.mget(keys);
  return challengeIds.map((id, i) => toStats(id, values[i * 2] ?? null, values[i * 2 + 1] ?? null));
}

/** Counts one vote per visitor per challenge per day; repeats return current stats uncounted. */
export async function recordVote(kv: KvStore, challengeId: string, ipHash: string, spottedSwarm: boolean) {
  const fresh = await kv.setNx(KEYS.voted(challengeId, ipHash), 86_400);
  if (fresh) {
    await kv.incr(KEYS.votesTotal(challengeId));
    if (spottedSwarm) await kv.incr(KEYS.votesCorrect(challengeId));
  }
  const [stats] = await readStats(kv, [challengeId]);
  return { counted: fresh, stats: stats! };
}

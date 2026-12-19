"use client";

import type { VoteStats } from "@/types/live";
import { Icon } from "@/components/icons";
import { BottomTicks, Dot, buttonClass } from "@/components/ui/Studio";

export function VerdictBanner({
  correct,
  score,
  stats,
  persistence,
  onNext,
  nextLabel,
  nextTitle,
  swarmAmount,
  soloAmount,
  takesAnchor = "#takes",
}: {
  correct: boolean;
  score: { correct: number; total: number; voted: number };
  stats: VoteStats | undefined;
  persistence: "redis" | "memory" | null;
  onNext: () => void;
  nextLabel: string;
  nextTitle?: string;
  swarmAmount: string;
  soloAmount: string;
  takesAnchor?: string;
}) {
  const pct = stats?.accuracyPct;
  return (
    <div role="status" className="animate-rise relative flex flex-wrap items-center gap-x-8 gap-y-4 border-b border-rule bg-white/45 px-5 py-5 sm:px-10">
      <div className="min-w-0 flex-1">
        <p className="flex items-center gap-2.5 text-[20px] font-medium leading-tight tracking-[-0.03em] text-ink sm:text-[22px]">
          <Dot tone={correct ? "accent" : "ink"} className="size-[7px]" />
          {correct ? `You spotted the ${swarmAmount} swarm.` : `The ${soloAmount} solo fooled you.`}
        </p>
        <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 pl-[17px] font-mono text-[12px] text-ink-3">
          {stats && stats.totalVotes > 0 && pct !== null && pct !== undefined ? (
            <>
              <span className="relative h-px w-24 bg-black/15">
                <span className="absolute inset-y-[-0.5px] left-0 h-[2px] bg-ink" style={{ width: `${pct}%` }} />
              </span>
              <span>
                <span className="tabular text-ink">{pct}%</span> of {stats.totalVotes.toLocaleString()} voter{stats.totalVotes === 1 ? "" : "s"} spotted the swarm
              </span>
            </>
          ) : (
            <span>Community accuracy loads after the first recorded vote.</span>
          )}
          {persistence === "memory" ? <span className="text-ink-3/70">(live count on this server)</span> : null}
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <span className="tabular mr-2 font-mono text-[12.5px] text-ink-3" title="Swarms spotted this session">
          Session <span className="text-ink">{score.correct}</span>/{score.total}
        </span>
        <a href={takesAnchor} className={buttonClass.secondary}>
          All takes
        </a>
        <button type="button" onClick={onNext} title={nextTitle} className={buttonClass.primary}>
          {nextLabel}
          <Icon name="arrow-right" className="size-3.5" />
        </button>
      </div>
      <BottomTicks />
    </div>
  );
}

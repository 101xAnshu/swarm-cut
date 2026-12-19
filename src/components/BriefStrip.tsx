"use client";

import type { VoteStats } from "@/types/live";
import { Icon } from "@/components/icons";
import { BottomTicks, Dot, buttonClass, frameClass } from "@/components/ui/Studio";

export interface Verdict {
  correct: boolean;
  stats: VoteStats | undefined;
  persistence: "redis" | "memory" | null;
}

/**
 * One fixed-height band under the header. Before a vote it carries the brief; after a
 * vote it turns into the verdict in place, so nothing else on the page moves.
 */
export function BriefStrip({
  resetKey,
  brief,
  model,
  soloUsd,
  swarmUsd,
  round,
  rounds,
  takeCount,
  verdict,
  onAllTakes,
  onPrompts,
  onNext,
  nextLabel,
  nextTitle,
}: {
  resetKey: string;
  brief: string;
  model: string;
  soloUsd: string;
  swarmUsd: string;
  round: number;
  rounds: number;
  takeCount: number;
  verdict: Verdict | null;
  onAllTakes: () => void;
  onPrompts: () => void;
  onNext: () => void;
  nextLabel: string;
  nextTitle?: string;
}) {
  const pad = (n: number) => String(n).padStart(2, "0");
  return (
    <div className="shrink-0 border-b border-rule">
      <div className={frameClass}>
        <div aria-hidden="true" className="blueprint pointer-events-none absolute inset-0" />
        <div
          key={`${resetKey}:${verdict ? "verdict" : "brief"}`}
          className="animate-rise relative flex flex-col gap-x-10 gap-y-3 px-4 py-4 sm:px-6 lg:h-[104px] lg:flex-row lg:items-center lg:justify-between lg:py-0"
        >
          {verdict ? (
            <>
              <div role="status" className="min-w-0 flex-1">
                <p className="flex items-center gap-2.5 text-[21px] font-medium leading-[1.15] tracking-[-0.035em] text-ink sm:text-[24px] xl:text-[28px]">
                  <Dot tone={verdict.correct ? "accent" : "ink"} className="size-[7px]" />
                  {verdict.correct ? `You spotted the ${swarmUsd} swarm.` : `The ${soloUsd} solo fooled you.`}
                </p>
                <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 pl-[17px] font-mono text-[12px] text-ink-3 lg:flex-nowrap">
                  <span className="min-w-0 truncate text-ink-2" title={brief}>
                    “{brief}”
                  </span>
                  {verdict.stats && verdict.stats.totalVotes > 0 && verdict.stats.accuracyPct !== null ? (
                    <>
                      <span className="relative h-px w-16 shrink-0 bg-black/15">
                        <span className="absolute inset-y-[-0.5px] left-0 h-[2px] bg-ink" style={{ width: `${verdict.stats.accuracyPct}%` }} />
                      </span>
                      <span className="shrink-0 whitespace-nowrap">
                        <span className="tabular text-ink">{verdict.stats.accuracyPct}%</span> of {verdict.stats.totalVotes.toLocaleString()} voter
                        {verdict.stats.totalVotes === 1 ? "" : "s"} spotted it
                      </span>
                    </>
                  ) : (
                    <span className="shrink-0">Community accuracy appears after the first vote.</span>
                  )}
                  {verdict.persistence === "memory" ? <span className="shrink-0 whitespace-nowrap text-ink-3/70">(live count on this server)</span> : null}
                </div>
              </div>
              <div className="flex shrink-0 flex-wrap items-center gap-2">
                <button type="button" onClick={onAllTakes} className={buttonClass.secondarySm}>
                  All {takeCount} takes
                </button>
                <button type="button" onClick={onPrompts} className={buttonClass.secondarySm}>
                  Prompts
                </button>
                <button type="button" onClick={onNext} title={nextTitle} className={buttonClass.primarySm}>
                  {nextLabel}
                  <Icon name="arrow-right" className="size-3.5" />
                </button>
              </div>
            </>
          ) : (
            <>
              <h1 className="line-clamp-2 min-w-0 max-w-[960px] text-balance text-[22px] font-medium leading-[1.1] tracking-[-0.035em] text-ink sm:text-[26px] xl:text-[32px]">
                {brief}
              </h1>
              <div className="shrink-0 font-mono text-[12px] leading-[1.65] text-ink-3 lg:text-right">
                <p>
                  <span className="tabular">
                    Round {pad(round)} / {pad(rounds)}
                  </span>{" "}
                  · <span className="text-ink">which cut cost {swarmUsd}?</span>
                </p>
                <p>
                  <span className="whitespace-nowrap">Same model · {model}</span> <span className="whitespace-nowrap">· {soloUsd} solo vs {swarmUsd} swarm</span>
                </p>
              </div>
            </>
          )}
        </div>
        <BottomTicks />
      </div>
    </div>
  );
}

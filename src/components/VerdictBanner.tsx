"use client";

import type { VoteStats } from "@/types/live";
import { Icon } from "@/components/icons";

export function VerdictBanner({
  correct,
  score,
  stats,
  persistence,
  onNext,
  nextLabel,
  takesAnchor = "#takes",
}: {
  correct: boolean;
  score: { correct: number; total: number; voted: number };
  stats: VoteStats | undefined;
  persistence: "redis" | "memory" | null;
  onNext: () => void;
  nextLabel: string;
  takesAnchor?: string;
}) {
  const tone = correct
    ? "border-gold/50 bg-gradient-to-r from-gold/[0.18] via-gold/[0.05] to-transparent shadow-[0_0_90px_-24px_rgba(245,166,35,0.7)]"
    : "border-fooled/40 bg-gradient-to-r from-fooled/[0.14] via-cyan/[0.04] to-transparent shadow-[0_0_90px_-24px_rgba(125,211,252,0.45)]";
  const pct = stats?.accuracyPct;
  return (
    <div role="status" className={`animate-flash relative mt-4 overflow-hidden rounded-2xl border px-5 py-4 ${tone}`}>
      <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
        <div className="min-w-0 flex-1">
          <p className={`font-mono text-[11px] tracking-[0.3em] ${correct ? "text-gold-soft" : "text-fooled"}`}>VERDICT</p>
          <h2 className="mt-1 text-2xl font-bold tracking-tight text-white sm:text-3xl">
            {correct ? "NAILED IT" : "FOOLED"}
            <span className="font-serif text-xl font-normal italic text-neutral-200 sm:text-2xl">
              {correct ? " — You spotted the $5.00 Swarm" : " — The 50¢ Solo beat the Swarm for you!"}
            </span>
          </h2>
          <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-neutral-400">
            {stats && stats.totalVotes > 0 && pct !== null && pct !== undefined ? (
              <>
                <span className="relative h-1.5 w-32 overflow-hidden rounded-full bg-white/10">
                  <span className="absolute inset-y-0 left-0 rounded-full bg-gold" style={{ width: `${pct}%` }} />
                </span>
                <span>
                  <span className="tabular font-mono text-neutral-100">{pct}%</span> of {stats.totalVotes.toLocaleString()} voter{stats.totalVotes === 1 ? "" : "s"} spotted the swarm
                </span>
              </>
            ) : (
              <span>Community accuracy loads after the first recorded vote.</span>
            )}
            {persistence === "memory" ? <span className="font-mono text-[10px] text-neutral-600">(live count on this server)</span> : null}
          </div>
        </div>
        <div className="flex items-center gap-4">
          <div className="text-right">
            <p className="font-mono text-[10px] tracking-[0.25em] text-neutral-500">SESSION</p>
            <p className="tabular font-mono text-2xl text-white">
              <span className="text-gold-soft">{score.correct}</span>/{score.total}
            </p>
          </div>
          <div className="flex flex-col gap-2 sm:flex-row">
            <button
              type="button"
              onClick={onNext}
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-white px-4 py-2 text-sm font-semibold text-black transition hover:bg-gold-soft"
            >
              {nextLabel}
              <Icon name="arrow-right" />
            </button>
            <a href={takesAnchor} className="inline-flex items-center justify-center gap-2 rounded-lg border border-white/15 px-4 py-2 text-sm text-neutral-200 transition hover:border-white/35">
              All takes
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}

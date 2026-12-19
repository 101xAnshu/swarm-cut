"use client";

import type { Challenge } from "@/types/swarm";
import { Icon } from "@/components/icons";

export function Header({
  challenges,
  activeId,
  results,
  score,
  onSelect,
  onHowItWorks,
}: {
  challenges: Challenge[];
  activeId: string;
  results: Record<string, boolean | undefined>;
  score: { correct: number; total: number };
  onSelect: (id: string) => void;
  onHowItWorks: () => void;
}) {
  return (
    <header className="sticky top-0 z-40 border-b border-white/[0.06] bg-obsidian/80 backdrop-blur-xl">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-4 gap-y-2 px-4 py-2.5 sm:px-6">
        <a href="#top" className="flex shrink-0 items-center gap-2.5" aria-label="Swarm Cut home">
          <span className="relative flex size-2.5">
            <span className="animate-pulse-dot absolute inset-0 rounded-full bg-gold" />
          </span>
          <span className="text-sm font-bold tracking-[0.34em] text-white">SWARM CUT</span>
        </a>

        <nav aria-label="Challenges" className="scrollbar-none order-last -mx-1 flex w-full gap-1 overflow-x-auto px-1 md:order-none md:w-auto md:flex-1">
          {challenges.map((c, i) => {
            const active = c.id === activeId;
            const result = results[c.id];
            return (
              <button
                key={c.id}
                type="button"
                aria-current={active ? "true" : undefined}
                onClick={() => onSelect(c.id)}
                className={`flex shrink-0 items-center gap-2 rounded-full border px-3 py-1.5 text-xs transition ${
                  active ? "border-white/25 bg-white/[0.08] text-white" : "border-transparent text-neutral-400 hover:border-white/10 hover:text-neutral-200"
                }`}
              >
                <span className="font-mono text-[10px] text-neutral-500">{String(i + 1).padStart(2, "0")}</span>
                <span className="whitespace-nowrap">{c.title}</span>
                <span
                  aria-label={result === undefined ? "not voted" : result ? "spotted" : "fooled"}
                  className={`size-1.5 rounded-full ${result === undefined ? "bg-white/15" : result ? "bg-gold" : "bg-fooled"}`}
                />
              </button>
            );
          })}
        </nav>

        <div className="ml-auto flex shrink-0 items-center gap-2 md:ml-0">
          <span className="tabular rounded-full border border-white/10 bg-white/[0.03] px-3 py-1.5 font-mono text-xs text-neutral-300" title="Swarms spotted this session">
            <span className="text-gold-soft">{score.correct}</span>/{score.total}
          </span>
          <button
            type="button"
            onClick={onHowItWorks}
            className="inline-flex items-center gap-1.5 rounded-full border border-white/10 px-3 py-1.5 text-xs text-neutral-300 transition hover:border-white/25 hover:text-white"
          >
            <Icon name="info" className="size-3.5" />
            <span className="hidden sm:inline">How it works</span>
          </button>
          <a
            href="#live"
            className="inline-flex items-center gap-1.5 rounded-full border border-gold/50 bg-gold/10 px-3 py-1.5 text-xs font-semibold text-gold-soft transition hover:bg-gold hover:text-black"
          >
            <Icon name="spark" className="size-3.5" />
            Live Challenger
          </a>
        </div>
      </div>
    </header>
  );
}

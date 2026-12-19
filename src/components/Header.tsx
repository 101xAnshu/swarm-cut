"use client";

import Link from "next/link";
import type { Challenge } from "@/types/swarm";
import { Icon } from "@/components/icons";
import { BottomTicks, Dot, StudioMark, buttonClass, frameClass } from "@/components/ui/Studio";

export type LiveStatus = "idle" | "rendering" | "ready";

function shortLabel(c: Challenge): string {
  return c.id.charAt(0).toUpperCase() + c.id.slice(1);
}

function Rounds({
  challenges,
  activeId,
  results,
  onSelect,
}: {
  challenges: Challenge[];
  activeId: string;
  results: Record<string, boolean | undefined>;
  onSelect: (id: string) => void;
}) {
  return (
    <>
      {challenges.map((c) => {
        const active = c.id === activeId;
        const result = results[c.id];
        return (
          <button
            key={c.id}
            type="button"
            title={c.title}
            aria-current={active ? "true" : undefined}
            onClick={() => onSelect(c.id)}
            className={`inline-flex h-8 shrink-0 items-center gap-2 rounded-md px-2.5 text-[13px] tracking-[-0.01em] transition-colors ${
              active ? "bg-black/[0.04] text-ink" : "text-ink-2 hover:text-ink"
            }`}
          >
            <span className="grid size-[5px] place-items-center">{active ? <Dot /> : null}</span>
            <span className={active ? "font-medium" : undefined}>{shortLabel(c)}</span>
            {result === undefined ? (
              <span className="sr-only">not judged</span>
            ) : (
              <>
                <Icon name={result ? "check" : "close"} className={`size-3 ${result ? "text-ink" : "text-ink-3"}`} strokeWidth={2} />
                <span className="sr-only">{result ? "spotted" : "fooled"}</span>
              </>
            )}
          </button>
        );
      })}
    </>
  );
}

export function Header({
  challenges,
  activeId,
  results,
  score,
  liveStatus,
  onSelect,
  onHowItWorks,
  onShare,
  onLive,
}: {
  challenges: Challenge[];
  activeId: string;
  results: Record<string, boolean | undefined>;
  score: { correct: number; voted: number; total: number };
  liveStatus: LiveStatus;
  onSelect: (id: string) => void;
  onHowItWorks: () => void;
  onShare: () => void;
  onLive: () => void;
}) {
  const canShare = score.voted > 0;
  return (
    <header className="relative z-30 shrink-0 border-b border-rule bg-canvas">
      <div className={`${frameClass} flex h-14 items-center gap-3 px-4 sm:px-6`}>
        <Link href="/" className="flex shrink-0 items-center gap-2.5" aria-label="Swarm Cut home">
          <StudioMark className="size-[18px]" />
          <span className="text-[15px] font-medium tracking-[-0.025em] text-ink">Swarm Cut</span>
        </Link>

        <nav aria-label="Screenings" className="absolute left-1/2 top-1/2 hidden -translate-x-1/2 -translate-y-1/2 items-center gap-0.5 lg:flex">
          <Rounds challenges={challenges} activeId={activeId} results={results} onSelect={onSelect} />
        </nav>

        <div className="ml-auto flex items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            onClick={onShare}
            disabled={!canShare}
            title={canShare ? "Swarms spotted this session. Open your score card." : "Swarms spotted this session"}
            aria-label={`Score ${score.correct} of ${score.total}${canShare ? ", open score card" : ""}`}
            className="tabular inline-flex h-8 items-center rounded-md border border-transparent px-2 font-mono text-[12.5px] text-ink-3 transition-colors enabled:border-black/10 enabled:bg-white enabled:hover:border-black/25 disabled:cursor-default"
          >
            <span className="text-ink">{score.correct}</span>/{score.total}
          </button>
          <button
            type="button"
            onClick={onHowItWorks}
            className="hidden h-8 rounded-md px-2.5 text-[13px] tracking-[-0.01em] text-ink-2 transition-colors hover:text-ink lg:inline-flex lg:items-center"
          >
            How it works
          </button>
          <button type="button" onClick={onLive} className={buttonClass.primarySm} title={liveStatus === "rendering" ? "Your duel is rendering" : liveStatus === "ready" ? "Your duel is ready to judge" : undefined}>
            {liveStatus !== "idle" ? <span aria-hidden="true" className={`size-[5px] rounded-full bg-vermilion ${liveStatus === "rendering" ? "animate-pulse-dot" : ""}`} /> : null}
            Try your brief
          </button>
        </div>
        <BottomTicks />
      </div>

      <div className="border-t border-rule lg:hidden">
        <div className={`${frameClass} scrollbar-none flex h-11 items-center gap-0.5 overflow-x-auto px-2 sm:px-4`}>
          <nav aria-label="Screenings" className="flex items-center gap-0.5">
            <Rounds challenges={challenges} activeId={activeId} results={results} onSelect={onSelect} />
          </nav>
          <button type="button" onClick={onHowItWorks} className="ml-auto h-8 shrink-0 rounded-md px-2.5 text-[13px] text-ink-2 hover:text-ink">
            How it works
          </button>
        </div>
      </div>
    </header>
  );
}

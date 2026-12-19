"use client";

import type { Challenge } from "@/types/swarm";
import { Icon } from "@/components/icons";
import { Dot, Mark, buttonClass } from "@/components/ui/Studio";

function shortLabel(c: Challenge): string {
  return c.id.charAt(0).toUpperCase() + c.id.slice(1);
}

function ScreeningLinks({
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
              active ? "text-ink" : "text-ink-2 hover:text-ink"
            }`}
          >
            <span className="grid size-[5px] place-items-center">{active ? <Dot /> : null}</span>
            <span className={active ? "font-medium" : undefined}>{shortLabel(c)}</span>
            {result === undefined ? (
              <span className="sr-only">not voted</span>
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
    <header className="sticky top-0 z-40 border-b border-rule bg-canvas/90 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-[1280px] items-center gap-6 border-x border-rule px-5 sm:px-10">
        <a href="#top" className="flex shrink-0 items-center gap-2.5" aria-label="Swarm Cut home">
          <Mark className="h-[15px] w-auto" />
          <span className="text-[15px] font-semibold tracking-[-0.02em] text-ink">Swarm Cut</span>
        </a>

        <nav aria-label="Screenings" className="ml-auto hidden items-center gap-0.5 md:flex">
          <ScreeningLinks challenges={challenges} activeId={activeId} results={results} onSelect={onSelect} />
          <span aria-hidden="true" className="mx-3 h-4 w-px bg-rule" />
          <button type="button" onClick={onHowItWorks} className="h-8 rounded-md px-2.5 text-[13px] tracking-[-0.01em] text-ink-2 transition-colors hover:text-ink">
            How it works
          </button>
        </nav>

        <div className="ml-auto flex shrink-0 items-center gap-4 md:ml-0">
          <span className="tabular font-mono text-[12.5px] text-ink-3" title="Swarms spotted this session">
            <span className="text-ink">{score.correct}</span>/{score.total}
          </span>
          <a href="#live" className={buttonClass.secondary}>
            Live Challenger
          </a>
        </div>
      </div>

      <div className="mx-auto max-w-[1280px] border-x border-t border-rule md:hidden">
        <nav aria-label="Screenings" className="scrollbar-none flex h-11 items-center gap-0.5 overflow-x-auto px-3">
          <ScreeningLinks challenges={challenges} activeId={activeId} results={results} onSelect={onSelect} />
          <button type="button" onClick={onHowItWorks} className="ml-auto h-8 shrink-0 rounded-md px-2.5 text-[13px] text-ink-2 hover:text-ink">
            How it works
          </button>
        </nav>
      </div>
    </header>
  );
}

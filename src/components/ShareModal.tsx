"use client";

import { useState } from "react";
import type { Challenge } from "@/types/swarm";
import { Icon } from "@/components/icons";
import { copyText } from "@/components/ui/CopyChip";
import { Modal } from "@/components/ui/Modal";
import { Dot, buttonClass } from "@/components/ui/Studio";

export function buildShareText(correct: number, voted: number, url: string): string {
  const head = voted === 0 ? "Can you spot the $5 AI video?" : `I spotted the $5 AI video ${correct}/${voted} times on Swarm Cut.`;
  return `${head} One AI director with one take vs ten directors with best of ten, same model. Can you tell?${url ? ` ${url}` : ""}`;
}

export function ShareModal({
  open,
  onClose,
  challenges,
  results,
  score,
  url,
  onSelect,
  onPlayAgain,
  onLive,
}: {
  open: boolean;
  onClose: () => void;
  challenges: Challenge[];
  results: Record<string, boolean | undefined>;
  score: { correct: number; voted: number; total: number };
  url: string;
  onSelect: (id: string) => void;
  onPlayAgain: () => void;
  onLive: () => void;
}) {
  const [copied, setCopied] = useState(false);
  const done = score.voted === score.total;
  const text = buildShareText(score.correct, score.voted, url);
  const intent = `https://x.com/intent/tweet?text=${encodeURIComponent(text)}`;

  return (
    <Modal open={open} onClose={onClose} label="Your Swarm Cut score" size="md">
      <div className="wash px-6 pb-5 pr-14 pt-6" data-wash={done ? "soft" : undefined}>
        <p className="tabular text-[72px] font-medium leading-none tracking-[-0.05em] text-ink">
          {score.correct}
          <span className="text-ink/25">/{done ? score.total : score.voted}</span>
        </p>
        <p className="mt-2 font-mono text-[12px] text-ink-3">
          Swarms spotted · {done ? "all three screenings judged" : `${score.voted} of ${score.total} screenings judged`}
        </p>
      </div>
      <ul className="border-y border-rule">
        {challenges.map((c, i) => {
          const r = results[c.id];
          return (
            <li key={c.id} className="border-b border-rule last:border-b-0">
              <button type="button" onClick={() => onSelect(c.id)} className="flex w-full items-center gap-3 px-6 py-2.5 text-left transition-colors hover:bg-black/[0.03]">
                <span className="tabular font-mono text-[11.5px] text-ink-3">{String(i + 1).padStart(2, "0")}</span>
                <span className="min-w-0 flex-1 truncate text-[14px] font-medium tracking-[-0.015em] text-ink">{c.title}</span>
                <span className={`inline-flex items-center gap-1.5 font-mono text-[12px] ${r === undefined ? "text-ink-3" : r ? "text-ink" : "text-ink-2"}`}>
                  {r === undefined ? null : <Dot tone={r ? "accent" : "ink"} />}
                  {r === undefined ? "Not judged" : r ? "Spotted" : "Fooled"}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      <div className="px-6 py-5">
        <p className="border border-rule bg-white/60 px-3.5 py-3 font-mono text-[12px] leading-[1.6] text-ink-2">{text}</p>
        <div className="mt-3 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={async () => {
              if (await copyText(text)) {
                setCopied(true);
                window.setTimeout(() => setCopied(false), 1600);
              }
            }}
            className={buttonClass.secondarySm}
          >
            <Icon name={copied ? "check" : "copy"} className="size-3.5" />
            {copied ? "Copied" : "Copy"}
          </button>
          <a href={intent} target="_blank" rel="noopener noreferrer" className={buttonClass.primarySm}>
            Post on X
            <Icon name="external" className="size-3.5" />
          </a>
        </div>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-rule px-6 py-4">
        <button type="button" onClick={onPlayAgain} className="inline-flex h-8 items-center gap-1.5 rounded-md px-2 text-[13px] text-ink-2 transition-colors hover:bg-black/[0.04] hover:text-ink">
          <Icon name="restart" className="size-3.5" />
          Play again
        </button>
        <button type="button" onClick={onLive} className={buttonClass.secondarySm}>
          Try your own brief
          <Icon name="arrow-right" className="size-3.5" />
        </button>
      </div>
    </Modal>
  );
}

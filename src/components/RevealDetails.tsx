"use client";

import Image from "next/image";
import { useState } from "react";
import type { Narrator } from "@/hooks/useNarrator";
import type { Challenge, DirectorTake } from "@/types/swarm";
import { formatCriticScore, formatUsd } from "@/lib/pricing";
import { Icon } from "@/components/icons";
import { copyText } from "@/components/ui/CopyChip";
import { MediaSlate } from "@/components/ui/MediaSlate";
import { BandHeading, Dot, buttonClass } from "@/components/ui/Studio";
import { TakeThumb } from "@/components/ui/TakeThumb";
import { Waveform } from "@/components/ui/Waveform";

const wordCount = (s: string) => s.trim().split(/\s+/).filter(Boolean).length;

export function Bullets({ items, className = "" }: { items: React.ReactNode[]; className?: string }) {
  return (
    <ul className={`space-y-2 font-mono text-[12.5px] leading-[1.6] text-ink-2 ${className}`}>
      {items.map((item, i) => (
        <li key={i} className="flex gap-2.5">
          <Dot className="mt-[0.62em]" />
          <span className="min-w-0">{item}</span>
        </li>
      ))}
    </ul>
  );
}

export function PromptComparison({ solo, winner, soloCost, swarmCost }: { solo: DirectorTake; winner: DirectorTake; soloCost: number; swarmCost: number }) {
  const cells = [
    { key: "solo", heading: `Solo — ${formatUsd(soloCost)}`, take: solo, sub: "1 director · 1 take · raw brief", wash: undefined },
    { key: "swarm", heading: `Swarm — ${formatUsd(swarmCost)}`, take: winner, sub: "Winning cut · best of 10", wash: "on" as const },
  ];
  return (
    <section aria-labelledby="prompt-heading" className="animate-rise">
      <BandHeading id="prompt-heading" title="Same model, different direction">
        <p className="max-w-sm font-mono text-[12.5px] leading-[1.6] text-ink-3">The exact prompts each side sent to wan3.0-video.</p>
      </BandHeading>
      <div className="grid gap-px border-b border-rule bg-rule md:grid-cols-2">
        {cells.map((c) => (
          <article key={c.key} className="wash flex flex-col bg-canvas px-5 py-8 sm:px-10 sm:py-10" data-wash={c.wash}>
            <h3 className="text-[20px] font-medium leading-[1.2] tracking-[-0.025em] text-ink">{c.heading}</h3>
            <p className="mt-1 font-mono text-[12px] text-ink-3">{c.sub}</p>
            <p className="mt-6 flex-1 whitespace-pre-wrap font-mono text-[13px] leading-[1.65] text-ink">{c.take.prompt}</p>
            <Bullets
              className="mt-8"
              items={[`${wordCount(c.take.prompt)} words`, `${c.take.directorName} · ${c.take.lensStyle}`, `Critic score ${formatCriticScore(c.take.criticScore)}`]}
            />
          </article>
        ))}
      </div>
    </section>
  );
}

export function SwarmFilmstrip({ challenge, onInspect }: { challenge: Challenge; onInspect: (index: number) => void }) {
  const spend = challenge.swarmTakes.reduce((sum, t) => sum + t.costUsd, 0);
  const n = challenge.swarmTakes.length;
  return (
    <section id="takes" aria-labelledby="takes-heading" className="animate-rise scroll-mt-28">
      <BandHeading id="takes-heading" title={n === 10 ? "All ten takes" : `All ${n} takes`}>
        <p className="tabular font-mono text-[12.5px] text-ink-3">
          {n} × {formatUsd(challenge.swarmTakes[0]?.costUsd ?? 0.5)} = <span className="text-ink">{formatUsd(spend)}</span>
        </p>
      </BandHeading>
      <ol className="grid grid-cols-2 gap-px border-b border-rule bg-rule lg:grid-cols-5">
        {challenge.swarmTakes.map((take, i) => {
          const winner = take.id === challenge.swarmWinnerId;
          return (
            <li key={take.id} className="flex bg-canvas">
              <button type="button" onClick={() => onInspect(i)} className="wash group flex w-full flex-col p-3 text-left sm:p-4" data-wash={winner ? "soft" : undefined}>
                <div className="relative aspect-video w-full overflow-hidden border border-black/[0.12] bg-ink">
                  <TakeThumb thumbnailUrl={take.thumbnailUrl} videoUrl={take.videoUrl} alt={`Take ${i + 1} by ${take.directorName}`} sizes="(min-width: 1024px) 240px, 46vw" />
                  <span className="absolute inset-0 grid place-items-center bg-ink/25 opacity-0 transition-opacity duration-200 group-hover:opacity-100">
                    <span className="grid size-8 place-items-center rounded-full bg-white text-ink">
                      <Icon name="play" className="size-3" />
                    </span>
                  </span>
                </div>
                <div className="mt-3 flex items-start justify-between gap-2">
                  <p className="min-w-0 text-[14px] font-medium leading-snug tracking-[-0.02em] text-ink sm:text-[15px]">{take.directorName}</p>
                  <span className="tabular shrink-0 pt-[2px] font-mono text-[11px] text-ink-3">{String(i + 1).padStart(2, "0")}</span>
                </div>
                <p className="mt-1 truncate font-mono text-[11.5px] text-ink-3">{take.lensStyle}</p>
                <div className="mt-3 flex items-center justify-between gap-2 font-mono text-[11.5px]">
                  <span className="tabular text-ink">{formatCriticScore(take.criticScore)}</span>
                  {winner ? (
                    <span className="inline-flex items-center gap-1.5 text-vermilion">
                      <Dot />
                      Winner
                    </span>
                  ) : null}
                </div>
              </button>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

export function PosterCell({ challenge, onZoom }: { challenge: Challenge; onZoom: () => void }) {
  const [posterFailed, setPosterFailed] = useState(!challenge.posterUrl);
  return (
    <article className="flex flex-col bg-canvas px-5 py-8 sm:px-8 sm:py-10">
      <button
        type="button"
        onClick={onZoom}
        disabled={posterFailed}
        className="group relative aspect-[3/4] w-full max-w-[300px] self-center overflow-hidden border border-black/[0.12] bg-[#E9E9E9] disabled:cursor-default lg:max-w-none"
        aria-label="Zoom theatrical poster"
      >
        {posterFailed ? (
          <MediaSlate title="Poster pending" compact />
        ) : (
          <>
            <Image
              src={challenge.posterUrl}
              alt={`${challenge.title} theatrical poster`}
              fill
              sizes="(min-width: 1024px) 360px, 300px"
              className="object-cover transition-transform duration-500 group-hover:scale-[1.02]"
              onError={() => setPosterFailed(true)}
            />
            <span className="absolute bottom-3 right-3 grid size-8 place-items-center rounded-lg bg-white text-ink opacity-0 shadow-[0_1px_2px_rgba(0,0,0,0.15)] transition-opacity group-hover:opacity-100">
              <Icon name="zoom" className="size-4" />
            </span>
          </>
        )}
      </button>
      <h3 className="mt-6 text-[20px] font-medium leading-[1.2] tracking-[-0.025em] text-ink">{challenge.title}</h3>
      <p className="mt-2 font-mono text-[12.5px] leading-[1.6] text-ink-2">{challenge.tagline}</p>
      <p className="mt-3 font-mono text-[11.5px] text-ink-3">Poster · gemini-3.1-flash-image-preview</p>
    </article>
  );
}

export function NarratorCell({ challenge, narrator }: { challenge: Challenge; narrator: Narrator }) {
  return (
    <article className="flex flex-col justify-between gap-10 bg-canvas px-5 py-8 sm:px-8 sm:py-10">
      <blockquote className="text-[22px] font-medium leading-[1.3] tracking-[-0.025em] text-ink sm:text-[24px]">“{challenge.narrationText}”</blockquote>
      <div>
        <div className="flex items-center gap-3 font-mono text-[12.5px]">
          <span className="text-ink">Narrator</span>
          <span className="text-ink-3">
            inworld-tts-2-flash · {challenge.narrationVoice}
          </span>
        </div>
        <div className="mt-4 flex items-center gap-3 border-t border-rule pt-4">
          <button type="button" onClick={narrator.toggle} disabled={narrator.failed} className={buttonClass.secondary}>
            <Icon name={narrator.playing ? "pause" : "play"} className="size-3" />
            {narrator.failed ? "Narration unavailable" : narrator.playing ? "Pause" : "Play voiceover"}
          </button>
          <Waveform active={narrator.playing} className={`h-3 ${narrator.playing ? "text-vermilion" : "text-ink-3"}`} />
          <span className="relative h-px flex-1 bg-black/15">
            <span className="absolute inset-y-[-0.5px] left-0 h-[2px] bg-vermilion" style={{ width: `${narrator.progress * 100}%` }} />
          </span>
        </div>
      </div>
    </article>
  );
}

export function buildShareText(correct: number, voted: number, url: string): string {
  const head = voted === 0 ? "Can you spot the $5 AI video?" : `I spotted the $5 AI video ${correct}/${voted} times on Swarm Cut.`;
  return `${head} One AI director with one take vs ten directors with best of ten, same model. Can you tell?${url ? ` ${url}` : ""}`;
}

export function ShareCell({ correct, voted, total, url }: { correct: number; voted: number; total: number; url: string }) {
  const [copied, setCopied] = useState(false);
  const text = buildShareText(correct, voted, url);
  const intent = `https://x.com/intent/tweet?text=${encodeURIComponent(text)}`;
  return (
    <article className="wash flex flex-col justify-between gap-10 bg-canvas px-5 py-8 sm:px-8 sm:py-10" data-wash={voted === total ? "soft" : undefined}>
      <div>
        <p className="tabular text-[72px] font-medium leading-none tracking-[-0.05em] text-ink">
          {correct}
          <span className="text-ink/25">/{voted === total ? total : voted}</span>
        </p>
        <p className="mt-3 font-mono text-[12.5px] text-ink-3">{voted === total ? "All three screenings judged." : `${voted} of ${total} screenings judged.`}</p>
      </div>
      <div>
        <p className="font-mono text-[12.5px] leading-[1.65] text-ink-2">{text}</p>
        <div className="mt-5 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={async () => {
              if (await copyText(text)) {
                setCopied(true);
                window.setTimeout(() => setCopied(false), 1600);
              }
            }}
            className={buttonClass.secondary}
          >
            <Icon name={copied ? "check" : "copy"} className="size-3.5" />
            {copied ? "Copied" : "Copy"}
          </button>
          <a href={intent} target="_blank" rel="noopener noreferrer" className={buttonClass.primary}>
            Post on X
            <Icon name="external" className="size-3.5" />
          </a>
        </div>
      </div>
    </article>
  );
}

export function EditorialBand({
  challenge,
  narrator,
  onZoom,
  score,
  url,
}: {
  challenge: Challenge;
  narrator: Narrator;
  onZoom: () => void;
  score: { correct: number; voted: number; total: number };
  url: string;
}) {
  return (
    <section aria-labelledby="editorial-heading" className="animate-rise">
      <BandHeading id="editorial-heading" title="Poster, voice and score">
        <p className="max-w-sm font-mono text-[12.5px] leading-[1.6] text-ink-3">Every asset for this screening was generated on GMI Cloud.</p>
      </BandHeading>
      <div className="grid gap-px border-b border-rule bg-rule md:grid-cols-2 lg:grid-cols-3">
        <PosterCell challenge={challenge} onZoom={onZoom} />
        <NarratorCell challenge={challenge} narrator={narrator} />
        <div className="md:col-span-2 md:grid lg:col-span-1">
          <ShareCell correct={score.correct} voted={score.voted} total={score.total} url={url} />
        </div>
      </div>
    </section>
  );
}

export function ProductionNotes({ challenge }: { challenge: Challenge }) {
  const n = challenge.productionNotes;
  const rows = [
    ["Clips rendered", String(n.totalClipCount)],
    ["Video spend", formatUsd(n.totalVideoSpendUsd)],
    ["Poster spend", formatUsd(n.posterSpendUsd)],
    ["Models", n.modelsUsed.join(", ")],
  ];
  return (
    <dl className="grid grid-cols-2 gap-px border-b border-rule bg-rule sm:grid-cols-4">
      {rows.map(([k, v]) => (
        <div key={k} className="min-w-0 bg-canvas px-5 py-5 sm:px-8">
          <dt className="text-[13px] font-medium tracking-[-0.01em] text-ink">{k}</dt>
          <dd className="mt-1 truncate font-mono text-[12px] text-ink-3" title={v}>
            {v}
          </dd>
        </div>
      ))}
    </dl>
  );
}

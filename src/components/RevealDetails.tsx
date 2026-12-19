"use client";

import Image from "next/image";
import { useState } from "react";
import type { Narrator } from "@/hooks/useNarrator";
import type { Challenge, DirectorTake } from "@/types/swarm";
import { criticScorePct, formatCriticScore, formatUsd } from "@/lib/pricing";
import { Icon } from "@/components/icons";
import { copyText } from "@/components/ui/CopyChip";
import { MediaSlate } from "@/components/ui/MediaSlate";
import { TakeThumb } from "@/components/ui/TakeThumb";
import { Waveform } from "@/components/ui/Waveform";

const wordCount = (s: string) => s.trim().split(/\s+/).filter(Boolean).length;

export function PromptComparison({ solo, winner, soloCost, swarmCost }: { solo: DirectorTake; winner: DirectorTake; soloCost: number; swarmCost: number }) {
  const cards = [
    { tone: "cyan" as const, kicker: `${formatUsd(soloCost)} SOLO · 1 DIRECTOR · 1 TAKE`, title: solo.directorName, sub: solo.lensStyle, prompt: solo.prompt },
    { tone: "gold" as const, kicker: `${formatUsd(swarmCost)} SWARM · WINNING CUT`, title: winner.directorName, sub: winner.lensStyle, prompt: winner.prompt },
  ];
  return (
    <section aria-labelledby="prompt-heading" className="animate-rise">
      <SectionHeading id="prompt-heading" kicker="Exact prompt comparison" title="Same model. Different direction." />
      <div className="grid gap-4 md:grid-cols-2">
        {cards.map((c) => (
          <article key={c.tone} className={`rounded-2xl border p-5 ${c.tone === "gold" ? "border-gold/25 bg-gold/[0.04]" : "border-cyan/20 bg-cyan/[0.03]"}`}>
            <p className={`font-mono text-[11px] tracking-[0.2em] ${c.tone === "gold" ? "text-gold-soft" : "text-cyan"}`}>{c.kicker}</p>
            <h3 className="mt-2 text-lg font-semibold text-white">
              {c.title} <span className="font-normal text-neutral-500">· {c.sub}</span>
            </h3>
            <p className="mt-3 whitespace-pre-wrap font-mono text-[13px] leading-relaxed text-neutral-300">{c.prompt}</p>
            <p className="mt-3 font-mono text-[11px] text-neutral-500">{wordCount(c.prompt)} words</p>
          </article>
        ))}
      </div>
    </section>
  );
}

export function SectionHeading({ id, kicker, title, children }: { id?: string; kicker: string; title: string; children?: React.ReactNode }) {
  return (
    <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
      <div>
        <p className="font-mono text-[11px] uppercase tracking-[0.3em] text-neutral-500">{kicker}</p>
        <h2 id={id} className="mt-1 font-serif text-3xl text-white sm:text-4xl">
          {title}
        </h2>
      </div>
      {children}
    </div>
  );
}

export function SwarmFilmstrip({ challenge, onInspect }: { challenge: Challenge; onInspect: (index: number) => void }) {
  const spend = challenge.swarmTakes.reduce((sum, t) => sum + t.costUsd, 0);
  return (
    <section id="takes" aria-labelledby="takes-heading" className="animate-rise scroll-mt-24">
      <SectionHeading id="takes-heading" kicker={`The ${challenge.swarmTakes.length}-director swarm`} title="Every take, unedited.">
        <p className="font-mono text-xs text-neutral-500">
          {challenge.swarmTakes.length} × {formatUsd(challenge.swarmTakes[0]?.costUsd ?? 0.5)} = <span className="text-gold-soft">{formatUsd(spend)}</span>
        </p>
      </SectionHeading>
      <ol className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {challenge.swarmTakes.map((take, i) => {
          const winner = take.id === challenge.swarmWinnerId;
          return (
            <li key={take.id}>
              <button
                type="button"
                onClick={() => onInspect(i)}
                className={`group block w-full overflow-hidden rounded-xl border text-left transition hover:-translate-y-0.5 ${
                  winner ? "border-gold/60 bg-gold/[0.06] shadow-[0_0_40px_-14px_rgba(245,166,35,0.6)]" : "border-white/[0.08] bg-white/[0.02] hover:border-white/25"
                }`}
              >
                <div className="relative aspect-video overflow-hidden bg-black">
                  <TakeThumb thumbnailUrl={take.thumbnailUrl} videoUrl={take.videoUrl} alt={`Take ${i + 1} by ${take.directorName}`} sizes="(min-width: 1024px) 18vw, (min-width: 640px) 30vw, 46vw" />
                  <span className="absolute left-2 top-2 rounded bg-black/70 px-1.5 py-0.5 font-mono text-[10px] text-neutral-300">{String(i + 1).padStart(2, "0")}</span>
                  {winner ? <span className="absolute right-2 top-2 rounded bg-gold px-1.5 py-0.5 font-mono text-[10px] font-bold tracking-wider text-black">WINNER</span> : null}
                  <span className="absolute inset-0 grid place-items-center bg-black/40 opacity-0 transition group-hover:opacity-100">
                    <Icon name="play" className="size-8 text-white" />
                  </span>
                </div>
                <div className="space-y-1.5 p-3">
                  <p className="truncate text-sm font-medium text-white">{take.directorName}</p>
                  <p className="truncate font-mono text-[10px] uppercase tracking-wider text-neutral-500">{take.lensStyle}</p>
                  <div className="flex items-center gap-2">
                    <span className="relative h-1 flex-1 overflow-hidden rounded-full bg-white/10">
                      <span className={`absolute inset-y-0 left-0 rounded-full ${winner ? "bg-gold" : "bg-neutral-400"}`} style={{ width: `${criticScorePct(take.criticScore)}%` }} />
                    </span>
                    <span className={`tabular font-mono text-[11px] ${winner ? "text-gold-soft" : "text-neutral-400"}`}>{formatCriticScore(take.criticScore)}</span>
                  </div>
                </div>
              </button>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

export function PosterNarratorCard({ challenge, narrator, onZoom }: { challenge: Challenge; narrator: Narrator; onZoom: () => void }) {
  const [posterFailed, setPosterFailed] = useState(!challenge.posterUrl);
  return (
    <article className="grid gap-5 rounded-2xl border border-white/[0.08] bg-panel/60 p-4 sm:grid-cols-[minmax(0,200px)_1fr] sm:p-5">
      <button
        type="button"
        onClick={onZoom}
        disabled={posterFailed}
        className="group relative aspect-[3/4] overflow-hidden rounded-xl bg-black ring-1 ring-white/10 disabled:cursor-default"
        aria-label="Zoom theatrical poster"
      >
        {posterFailed ? (
          <MediaSlate title="Poster pending" compact />
        ) : (
          <>
            <Image src={challenge.posterUrl} alt="" aria-hidden fill sizes="200px" className="scale-110 object-cover opacity-40 blur-xl" />
            <Image src={challenge.posterUrl} alt={`${challenge.title} theatrical poster`} fill sizes="200px" className="object-contain" onError={() => setPosterFailed(true)} />
            <span className="absolute bottom-2 right-2 grid size-8 place-items-center rounded-full bg-black/70 text-white opacity-0 transition group-hover:opacity-100">
              <Icon name="zoom" />
            </span>
          </>
        )}
      </button>
      <div className="flex min-w-0 flex-col">
        <p className="font-mono text-[11px] uppercase tracking-[0.25em] text-neutral-500">Poster · gemini-3.1-flash-image-preview</p>
        <h3 className="mt-1 font-serif text-3xl text-white">{challenge.title}</h3>
        <p className="font-serif text-lg italic text-neutral-400">{challenge.tagline}</p>
        <div className="mt-4 rounded-xl border border-white/[0.07] bg-black/30 p-4">
          <p className="font-mono text-[11px] uppercase tracking-[0.25em] text-neutral-500">
            Narrator · inworld-tts-2-flash · {challenge.narrationVoice}
          </p>
          <p className="mt-2 font-serif text-lg leading-snug text-neutral-200">“{challenge.narrationText}”</p>
          <div className="mt-3 flex items-center gap-3">
            <button
              type="button"
              onClick={narrator.toggle}
              disabled={narrator.failed}
              className="inline-flex items-center gap-2 rounded-lg border border-gold/40 bg-gold/10 px-3 py-2 text-xs font-semibold text-gold-soft transition hover:bg-gold hover:text-black disabled:cursor-not-allowed disabled:border-white/10 disabled:bg-transparent disabled:text-neutral-500"
            >
              <Icon name={narrator.playing ? "pause" : "play"} />
              {narrator.failed ? "Narration unavailable" : narrator.playing ? "Pause" : "Play voiceover"}
            </button>
            <Waveform active={narrator.playing} className="text-gold-soft" />
            <span className="relative h-1 flex-1 overflow-hidden rounded-full bg-white/10">
              <span className="absolute inset-y-0 left-0 bg-gold-soft" style={{ width: `${narrator.progress * 100}%` }} />
            </span>
          </div>
        </div>
      </div>
    </article>
  );
}

export function buildShareText(correct: number, voted: number, url: string): string {
  const head = voted === 0 ? "Can you spot the $5 AI video?" : `I spotted the $5 AI video ${correct}/${voted} times on Swarm Cut.`;
  return `${head} One AI director with one take vs ten directors with best of ten, same model. Can you tell?${url ? ` ${url}` : ""}`;
}

export function ShareCard({ correct, voted, total, url, highlight }: { correct: number; voted: number; total: number; url: string; highlight: boolean }) {
  const [copied, setCopied] = useState(false);
  const text = buildShareText(correct, voted, url);
  const intent = `https://x.com/intent/tweet?text=${encodeURIComponent(text)}`;
  return (
    <article className={`flex flex-col rounded-2xl border p-5 ${highlight ? "border-gold/50 bg-gradient-to-br from-gold/[0.12] to-transparent" : "border-white/[0.08] bg-panel/60"}`}>
      <p className="font-mono text-[11px] uppercase tracking-[0.25em] text-neutral-500">{highlight ? "Final cut" : "Share your score"}</p>
      <p className="tabular mt-2 font-mono text-5xl text-white">
        <span className="text-gold-soft">{correct}</span>
        <span className="text-neutral-600">/{voted === total ? total : voted}</span>
      </p>
      <p className="mt-1 text-sm text-neutral-400">{voted === total ? "All three screenings judged." : `${voted} of ${total} screenings judged.`}</p>
      <p className="mt-4 flex-1 font-serif text-lg italic leading-snug text-neutral-200">“{text}”</p>
      <div className="mt-4 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={async () => {
            if (await copyText(text)) {
              setCopied(true);
              window.setTimeout(() => setCopied(false), 1600);
            }
          }}
          className="inline-flex items-center gap-2 rounded-lg border border-white/15 px-3 py-2 text-sm text-neutral-100 transition hover:border-white/35"
        >
          <Icon name={copied ? "check" : "copy"} />
          {copied ? "Copied" : "Copy"}
        </button>
        <a href={intent} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 rounded-lg bg-white px-3 py-2 text-sm font-semibold text-black transition hover:bg-gold-soft">
          Post on X
          <Icon name="external" />
        </a>
      </div>
    </article>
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
    <dl className="grid grid-cols-2 gap-x-6 gap-y-2 rounded-2xl border border-white/[0.06] p-4 font-mono text-[11px] sm:grid-cols-4">
      {rows.map(([k, v]) => (
        <div key={k} className="min-w-0">
          <dt className="uppercase tracking-wider text-neutral-500">{k}</dt>
          <dd className="truncate text-neutral-300" title={v}>
            {v}
          </dd>
        </div>
      ))}
    </dl>
  );
}

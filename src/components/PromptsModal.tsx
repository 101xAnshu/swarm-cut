"use client";

import Image from "next/image";
import { useState } from "react";
import type { Narrator } from "@/hooks/useNarrator";
import type { Challenge, DirectorTake } from "@/types/swarm";
import { formatCriticScore, formatUsd } from "@/lib/pricing";
import { Icon } from "@/components/icons";
import { MediaSlate } from "@/components/ui/MediaSlate";
import { Modal } from "@/components/ui/Modal";
import { Dot, buttonClass } from "@/components/ui/Studio";
import { Waveform } from "@/components/ui/Waveform";

const wordCount = (s: string) => s.trim().split(/\s+/).filter(Boolean).length;

function PromptColumn({ heading, sub, take, swarm }: { heading: string; sub: string; take: DirectorTake; swarm: boolean }) {
  return (
    <article className="wash flex flex-col bg-canvas px-5 py-5 sm:px-6" data-wash={swarm ? "on" : undefined}>
      <h3 className="flex items-center gap-2 text-[17px] font-medium leading-[1.2] tracking-[-0.025em] text-ink">
        <Dot tone={swarm ? "accent" : "muted"} />
        {heading}
      </h3>
      <p className="mt-1 pl-[13px] font-mono text-[11.5px] text-ink-3">{sub}</p>
      <p className="mt-4 flex-1 whitespace-pre-wrap font-mono text-[12.5px] leading-[1.6] text-ink">{take.prompt}</p>
      <p className="mt-4 font-mono text-[11.5px] text-ink-3">
        {wordCount(take.prompt)} words · {take.directorName} · critic {formatCriticScore(take.criticScore)}
      </p>
    </article>
  );
}

/** Solo vs swarm prompt diff, poster and narrator for the active screening. */
export function PromptsModal({
  open,
  onClose,
  challenge,
  winner,
  narrator,
}: {
  open: boolean;
  onClose: () => void;
  challenge: Challenge;
  winner: DirectorTake;
  narrator: Narrator;
}) {
  const [zoom, setZoom] = useState(false);
  const [posterFailed, setPosterFailed] = useState(!challenge.posterUrl);
  const notes = challenge.productionNotes;
  const close = () => {
    setZoom(false);
    onClose();
  };

  return (
    <Modal open={open} onClose={close} label={zoom ? `${challenge.title} poster` : "Solo vs swarm prompts"} size="4xl">
      {zoom ? (
        <div>
          <div className="flex items-center gap-3 border-b border-rule py-3 pl-3 pr-14 sm:pl-4">
            <button type="button" onClick={() => setZoom(false)} className="inline-flex h-8 items-center gap-1.5 rounded-md px-2 text-[13px] text-ink-2 transition-colors hover:bg-black/[0.04] hover:text-ink">
              <Icon name="chevron-left" className="size-3.5" />
              Back to prompts
            </button>
            <span className="truncate font-mono text-[12px] text-ink-3">{challenge.title} · gemini-3.1-flash-image-preview</span>
          </div>
          <div className="p-4">
            <div className="relative mx-auto aspect-[3/4] max-h-[76vh] w-full overflow-hidden border border-black/[0.12] bg-[#E9E9E9]">
              <Image src={challenge.posterUrl} alt={`${challenge.title} theatrical poster`} fill sizes="(min-width: 896px) 896px, 100vw" className="object-contain" />
            </div>
          </div>
        </div>
      ) : (
        <div>
          <div className="border-b border-rule pb-4 pl-5 pr-14 pt-5 sm:pl-6">
            <h2 className="text-[22px] font-medium leading-[1.15] tracking-[-0.03em] text-ink">Same model, different direction</h2>
            <p className="mt-1 font-mono text-[12px] text-ink-3">The exact prompts each side sent to {challenge.model}.</p>
          </div>
          <div className="grid gap-px border-b border-rule bg-rule md:grid-cols-2">
            <PromptColumn heading={`Solo · ${formatUsd(challenge.soloCostUsd)}`} sub="1 director · 1 take · raw brief" take={challenge.soloTake} swarm={false} />
            <PromptColumn heading={`Swarm · ${formatUsd(challenge.swarmCostUsd)}`} sub={`Winning cut · best of ${challenge.swarmTakes.length}`} take={winner} swarm />
          </div>
          <div className="grid gap-px border-b border-rule bg-rule sm:grid-cols-[132px_1fr]">
            <div className="bg-canvas p-4">
              <button
                type="button"
                onClick={() => setZoom(true)}
                disabled={posterFailed}
                className="group relative mx-auto block aspect-[3/4] w-[100px] overflow-hidden border border-black/[0.12] bg-[#E9E9E9] disabled:cursor-default"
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
                      sizes="100px"
                      className="object-cover transition-transform duration-500 group-hover:scale-[1.04]"
                      onError={() => setPosterFailed(true)}
                    />
                    <span className="absolute bottom-1.5 right-1.5 grid size-6 place-items-center rounded-md bg-white text-ink opacity-0 shadow-[0_1px_2px_rgba(0,0,0,0.15)] transition-opacity group-hover:opacity-100">
                      <Icon name="zoom" className="size-3.5" />
                    </span>
                  </>
                )}
              </button>
            </div>
            <div className="flex min-w-0 flex-col justify-between gap-4 bg-canvas px-5 py-4 sm:px-6">
              <div>
                <p className="font-mono text-[11.5px] text-ink-3">
                  {challenge.title} · narrator · inworld-tts-2-flash · {challenge.narrationVoice}
                </p>
                <blockquote className="mt-2 text-[17px] font-medium leading-[1.35] tracking-[-0.02em] text-ink">“{challenge.narrationText}”</blockquote>
              </div>
              <div className="flex items-center gap-3">
                <button type="button" onClick={narrator.toggle} disabled={narrator.failed} className={buttonClass.secondarySm}>
                  <Icon name={narrator.playing ? "pause" : "play"} className="size-3" />
                  {narrator.failed ? "Narration unavailable" : narrator.playing ? "Pause" : "Play voiceover"}
                </button>
                <Waveform active={narrator.playing} className={`h-3 ${narrator.playing ? "text-vermilion" : "text-ink-3"}`} />
                <span className="relative h-px flex-1 bg-black/15">
                  <span className="absolute inset-y-[-0.5px] left-0 h-[2px] bg-vermilion" style={{ width: `${narrator.progress * 100}%` }} />
                </span>
              </div>
            </div>
          </div>
          <p className="px-5 py-3 font-mono text-[11.5px] leading-[1.6] text-ink-3 sm:px-6">
            {notes.totalClipCount} clips rendered · {formatUsd(notes.totalVideoSpendUsd)} video · {formatUsd(notes.posterSpendUsd)} poster · {notes.modelsUsed.join(", ")}
          </p>
        </div>
      )}
    </Modal>
  );
}

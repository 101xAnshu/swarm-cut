"use client";

import { useState } from "react";
import type { DualPlayer } from "@/hooks/useDualPlayer";
import type { Narrator } from "@/hooks/useNarrator";
import type { Side } from "@/types/swarm";
import { formatCriticScore } from "@/lib/pricing";
import { Icon } from "@/components/icons";
import { CopyChip } from "@/components/ui/CopyChip";
import { MediaSlate } from "@/components/ui/MediaSlate";
import { Dot } from "@/components/ui/Studio";
import { Waveform } from "@/components/ui/Waveform";

export interface Reel {
  src: string;
  poster?: string;
}

export interface RevealInfo {
  tone: "swarm" | "solo";
  /** Short label for the frame corner, e.g. "$5.00 swarm". */
  tag: string;
  /** Full caption, e.g. "$5.00 · 10 directors · best of 10". */
  badge: string;
  byline: string;
  score?: number;
  requestId?: string;
  onInspect?: () => void;
}

const SIDES: Side[] = ["A", "B"];

function timecode(t: number): string {
  const s = Math.floor(t);
  const f = Math.floor((t - s) * 24);
  return `00:00:${String(s).padStart(2, "0")}:${String(f).padStart(2, "0")}`;
}

function ReelFrame({
  side,
  reel,
  setRef,
  time,
  reveal,
  picked,
}: {
  side: Side;
  reel: Reel;
  setRef: (el: HTMLVideoElement | null) => void;
  time: number;
  reveal: RevealInfo | null;
  picked: boolean;
}) {
  const [failed, setFailed] = useState(!reel.src);
  return (
    <div className="relative aspect-video overflow-hidden border border-black/[0.12] bg-ink">
      {failed ? (
        <MediaSlate title={`Cut ${side} · reel not loaded`} detail={reel.src || "no source"} />
      ) : (
        <video
          ref={setRef}
          src={reel.src}
          poster={reel.poster || undefined}
          autoPlay
          muted
          loop
          playsInline
          preload="auto"
          onError={() => setFailed(true)}
          className="absolute inset-0 size-full object-cover"
        />
      )}
      <div className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between gap-2 p-2.5 sm:p-3">
        <span key={reveal ? "revealed" : "blind"} className="animate-rise inline-flex items-center gap-1.5 bg-canvas/95 px-2 py-[3px] font-mono text-[11.5px] text-ink">
          {reveal ? <Dot tone={reveal.tone === "swarm" ? "accent" : "muted"} /> : null}
          {reveal ? reveal.tag : `Cut ${side}`}
        </span>
        {picked ? <span className="bg-ink px-2 py-[3px] font-mono text-[11.5px] text-white">Your pick</span> : null}
      </div>
      <span className="tabular pointer-events-none absolute bottom-2.5 right-2.5 bg-black/45 px-1.5 py-[2px] font-mono text-[10.5px] text-white/85 sm:bottom-3 sm:right-3">
        {timecode(time)}
      </span>
    </div>
  );
}

function RevealCaption({ info }: { info: RevealInfo }) {
  return (
    <div className="animate-rise mt-3 flex min-h-[52px] flex-col justify-center gap-1.5">
      <div className="flex items-center gap-3">
        <span className="flex min-w-0 flex-1 items-center gap-2 text-[15px] font-medium tracking-[-0.02em] text-ink">
          <Dot tone={info.tone === "swarm" ? "accent" : "muted"} />
          <span className="truncate">{info.badge}</span>
        </span>
        {typeof info.score === "number" ? <span className="tabular shrink-0 font-mono text-[12.5px] text-ink">critic {formatCriticScore(info.score)}</span> : null}
      </div>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 pl-[13px]">
        <span className="min-w-0 truncate font-mono text-[12px] text-ink-2">{info.byline}</span>
        {info.requestId ? <CopyChip value={info.requestId} /> : null}
        {info.onInspect ? (
          <button type="button" onClick={info.onInspect} className="inline-flex items-center gap-1 font-mono text-[12px] text-ink underline decoration-black/25 underline-offset-[3px] hover:decoration-ink">
            Inspect
            <Icon name="arrow-right" className="size-3" />
          </button>
        ) : null}
      </div>
    </div>
  );
}

export function ScreeningDeck({
  player,
  reels,
  reveal,
  picked,
  onVote,
  voteAmount,
  narrator,
  resetKey,
  hideKeyHints = false,
}: {
  player: DualPlayer;
  reels: Record<Side, Reel>;
  reveal: Record<Side, RevealInfo> | null;
  picked: Side | null;
  onVote: (side: Side) => void;
  voteAmount: string;
  narrator?: Narrator | null;
  resetKey: string;
  hideKeyHints?: boolean;
}) {
  return (
    <div>
      <div className="grid gap-px border-b border-rule bg-rule md:grid-cols-2">
        {SIDES.map((side) => {
          const info = reveal?.[side] ?? null;
          return (
            <div key={side} className="wash flex flex-col bg-canvas p-4 sm:p-5" data-wash={info?.tone === "swarm" ? "soft" : undefined}>
              <ReelFrame
                key={`${resetKey}:${side}:${reels[side].src}`}
                side={side}
                reel={reels[side]}
                setRef={side === "A" ? player.setA : player.setB}
                time={side === "A" ? player.timeA : player.timeB}
                reveal={info}
                picked={picked === side}
              />
              {info ? (
                <RevealCaption info={info} />
              ) : (
                <button
                  type="button"
                  onClick={() => onVote(side)}
                  className="group mt-3 flex h-[52px] w-full items-center justify-between gap-3 rounded-lg border border-black/10 bg-white px-4 text-left shadow-[0_1px_2px_rgba(0,0,0,0.05)] transition-colors duration-150 hover:border-ink hover:bg-ink active:scale-[0.995]"
                >
                  <span className="text-[15px] font-medium tracking-[-0.02em] text-ink transition-colors group-hover:text-white">
                    Cut {side} cost {voteAmount}
                  </span>
                  {hideKeyHints ? (
                    <Icon name="arrow-right" className="size-4 text-ink-3 transition-colors group-hover:text-white" />
                  ) : (
                    <span className="hidden items-center gap-1 font-mono text-[11.5px] text-ink-3 transition-colors group-hover:text-white/70 sm:flex">
                      <kbd className="rounded border border-current/30 px-1.5 py-px">{side}</kbd>
                      <kbd className="rounded border border-current/30 px-1.5 py-px">{side === "A" ? "←" : "→"}</kbd>
                    </span>
                  )}
                </button>
              )}
            </div>
          );
        })}
      </div>
      <ControlBar player={player} narrator={narrator ?? null} hideKeyHints={hideKeyHints} />
    </div>
  );
}

function ControlButton({
  onClick,
  label,
  children,
  active = false,
  disabled = false,
  title,
}: {
  onClick: () => void;
  label: string;
  children: React.ReactNode;
  active?: boolean;
  disabled?: boolean;
  title?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      title={title ?? label}
      aria-pressed={active}
      className="inline-flex h-8 shrink-0 items-center gap-2 rounded-md px-2.5 text-[13px] tracking-[-0.01em] text-ink-2 transition-colors hover:bg-black/[0.04] hover:text-ink disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent"
    >
      <span className="grid size-4 place-items-center text-ink">{children}</span>
      <span className={active ? "text-ink" : undefined}>{label}</span>
      {active ? <Dot /> : null}
    </button>
  );
}

function ControlBar({ player, narrator, hideKeyHints }: { player: DualPlayer; narrator: Narrator | null; hideKeyHints: boolean }) {
  const audioLabel = player.audio === "off" ? "Clip audio" : `Audio · Cut ${player.audio}`;
  return (
    <div className="flex min-h-12 flex-wrap items-center gap-x-1 gap-y-1 border-b border-rule px-3 py-2 sm:px-8">
      <ControlButton onClick={player.toggle} label={player.playing ? "Pause" : "Play"}>
        <Icon name={player.playing ? "pause" : "play"} className="size-3.5" />
      </ControlButton>
      <ControlButton onClick={player.restart} label="Restart sync">
        <Icon name="restart" className="size-3.5" />
      </ControlButton>
      <ControlButton onClick={player.cycleAudio} label={audioLabel} active={player.audio !== "off"} title="Cycle clip audio: off, Cut A, Cut B">
        <Icon name={player.audio === "off" ? "volume-off" : "volume"} className="size-3.5" />
      </ControlButton>
      {narrator ? (
        <ControlButton
          onClick={narrator.toggle}
          label={narrator.failed ? "Narrator unavailable" : "Narrator"}
          active={narrator.playing}
          disabled={narrator.failed}
          title="Inworld TTS-2 Flash voiceover"
        >
          {narrator.playing ? <Waveform active className="h-3" /> : <Icon name="narrator" className="size-3.5" />}
        </ControlButton>
      ) : null}
      {hideKeyHints ? null : (
        <div className="ml-auto hidden items-center gap-5 font-mono text-[11.5px] text-ink-3 lg:flex">
          <span>
            <span className="text-ink">A</span> / <span className="text-ink">B</span> vote
          </span>
          <span>
            <span className="text-ink">Space</span> play
          </span>
          <span>
            <span className="text-ink">N</span> next
          </span>
        </div>
      )}
    </div>
  );
}

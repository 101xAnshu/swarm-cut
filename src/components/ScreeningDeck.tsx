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
  /** Caption headline, e.g. "$5.00 swarm · 10 directors". */
  badge: string;
  byline: string;
  score?: number;
  requestId?: string;
  onInspect?: () => void;
}

type Tone = "light" | "dark";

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
  tone,
}: {
  side: Side;
  reel: Reel | null;
  setRef: (el: HTMLVideoElement | null) => void;
  time: number;
  reveal: RevealInfo | null;
  picked: boolean;
  tone: Tone;
}) {
  const [failed, setFailed] = useState(!reel?.src);
  return (
    <div className={`relative aspect-video w-full overflow-hidden border bg-ink ${tone === "dark" ? "border-white/10" : "border-black/[0.12]"}`}>
      {!reel ? (
        <MediaSlate title={`Threading Cut ${side}`} />
      ) : failed ? (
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
      {reel ? (
        <span className="tabular pointer-events-none absolute bottom-2.5 right-2.5 bg-black/45 px-1.5 py-[2px] font-mono text-[10.5px] text-white/85 sm:bottom-3 sm:right-3">
          {timecode(time)}
        </span>
      ) : null}
    </div>
  );
}

function VoteButton({ side, amount, onVote, disabled, tone, keyHint }: { side: Side; amount: string; onVote: (s: Side) => void; disabled: boolean; tone: Tone; keyHint: boolean }) {
  const dark = tone === "dark";
  return (
    <button
      type="button"
      onClick={() => onVote(side)}
      disabled={disabled}
      className={`group flex h-[52px] w-full items-center justify-between gap-3 rounded-lg border px-4 text-left transition-colors duration-150 active:scale-[0.995] disabled:cursor-wait disabled:opacity-60 ${
        dark
          ? "border-white/15 bg-white/[0.04] hover:border-white hover:bg-white"
          : "border-black/10 bg-white shadow-[0_1px_2px_rgba(0,0,0,0.05)] hover:border-ink hover:bg-ink"
      }`}
    >
      <span className={`text-[15px] font-medium tracking-[-0.02em] transition-colors ${dark ? "text-white group-hover:text-ink" : "text-ink group-hover:text-white"}`}>
        Cut {side} cost {amount}
      </span>
      {keyHint ? (
        <kbd
          className={`hidden min-w-6 rounded border px-1.5 py-px text-center font-mono text-[11.5px] transition-colors sm:inline-block ${
            dark ? "border-white/25 text-white/60 group-hover:border-ink/30 group-hover:text-ink/70" : "border-black/15 text-ink-3 group-hover:border-white/30 group-hover:text-white/80"
          }`}
        >
          {side}
        </kbd>
      ) : (
        <Icon name="arrow-right" className={`size-4 transition-colors ${dark ? "text-white/50 group-hover:text-ink" : "text-ink-3 group-hover:text-white"}`} />
      )}
    </button>
  );
}

function RevealCaption({ info, tone }: { info: RevealInfo; tone: Tone }) {
  const dark = tone === "dark";
  return (
    <div className="animate-rise flex min-h-[52px] flex-col justify-center gap-1.5 lg:h-[52px]">
      <div className="flex items-center gap-3">
        <span className={`flex min-w-0 flex-1 items-center gap-2 text-[15px] font-medium tracking-[-0.02em] ${dark ? "text-white" : "text-ink"}`}>
          <Dot tone={info.tone === "swarm" ? "accent" : dark ? "white" : "muted"} />
          <span className="truncate">{info.badge}</span>
        </span>
        {typeof info.score === "number" ? (
          <span className={`tabular shrink-0 font-mono text-[12.5px] ${dark ? "text-white" : "text-ink"}`}>critic {formatCriticScore(info.score)}</span>
        ) : null}
      </div>
      <div className="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-1 pl-[13px] lg:flex-nowrap">
        <span className={`min-w-0 truncate font-mono text-[12px] ${dark ? "text-ash" : "text-ink-2"}`} title={info.byline}>
          {info.byline}
        </span>
        {info.requestId ? <CopyChip value={info.requestId} tone={tone} className="shrink-0" /> : null}
        {info.onInspect ? (
          <button
            type="button"
            onClick={info.onInspect}
            className={`inline-flex shrink-0 items-center gap-1 font-mono text-[12px] underline underline-offset-[3px] lg:ml-auto ${
              dark ? "text-white decoration-white/30 hover:decoration-white" : "text-ink decoration-black/25 hover:decoration-ink"
            }`}
          >
            Inspect
            <Icon name="arrow-right" className="size-3" />
          </button>
        ) : null}
      </div>
    </div>
  );
}

/**
 * Two synced reels side by side. With `fit`, each reel sizes itself from the cell height
 * on desktop so the whole stage stays inside its flex parent with no overflow.
 */
export function ScreeningStage({
  player,
  reels,
  reveal,
  picked,
  onVote,
  voteAmount,
  resetKey,
  tone = "light",
  keyHints = true,
  fit = false,
  className = "",
}: {
  player: DualPlayer;
  reels: Record<Side, Reel> | null;
  reveal: Record<Side, RevealInfo> | null;
  picked: Side | null;
  onVote: (side: Side) => void;
  voteAmount: string;
  resetKey: string;
  tone?: Tone;
  keyHints?: boolean;
  fit?: boolean;
  className?: string;
}) {
  return (
    <div
      className={`grid grid-cols-1 divide-y lg:grid-cols-2 lg:divide-x lg:divide-y-0 ${fit ? "lg:grid-rows-1" : ""} ${
        tone === "dark" ? "divide-white/[0.09]" : "divide-rule"
      } ${className}`}
    >
      {SIDES.map((side) => {
        const info = reveal?.[side] ?? null;
        const reel = reels?.[side] ?? null;
        return (
          <div key={side} className="wash flex min-h-0 min-w-0 flex-col p-4 xl:p-5" data-wash={info?.tone === "swarm" ? "soft" : undefined}>
            <div className={fit ? "stage-box" : undefined}>
              <div className={fit ? "stage-fit" : undefined}>
                <ReelFrame
                  key={`${resetKey}:${side}:${reel?.src ?? "pending"}`}
                  side={side}
                  reel={reel}
                  setRef={side === "A" ? player.setA : player.setB}
                  time={side === "A" ? player.timeA : player.timeB}
                  reveal={info}
                  picked={picked === side}
                  tone={tone}
                />
                <div className="mt-3">
                  {info ? (
                    <RevealCaption info={info} tone={tone} />
                  ) : (
                    <VoteButton side={side} amount={voteAmount} onVote={onVote} disabled={!reel} tone={tone} keyHint={keyHints} />
                  )}
                </div>
              </div>
            </div>
          </div>
        );
      })}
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
  tone,
}: {
  onClick: () => void;
  label: string;
  children: React.ReactNode;
  active?: boolean;
  disabled?: boolean;
  title?: string;
  tone: Tone;
}) {
  const dark = tone === "dark";
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      title={title ?? label}
      aria-pressed={active}
      className={`inline-flex h-8 shrink-0 items-center gap-2 rounded-md px-2.5 text-[13px] tracking-[-0.01em] transition-colors disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent ${
        dark ? "text-white/60 hover:bg-white/[0.06] hover:text-white" : "text-ink-2 hover:bg-black/[0.04] hover:text-ink"
      }`}
    >
      <span className={`grid size-4 place-items-center ${dark ? "text-white" : "text-ink"}`}>{children}</span>
      <span className={active ? (dark ? "text-white" : "text-ink") : undefined}>{label}</span>
      {active ? <Dot /> : null}
    </button>
  );
}

/** Play/pause, resync, clip audio and narrator toggles for a pair of reels. */
export function PlaybackControls({ player, narrator, tone = "light" }: { player: DualPlayer; narrator: Narrator | null; tone?: Tone }) {
  const audioLabel = player.audio === "off" ? "Clip audio" : `Audio · Cut ${player.audio}`;
  return (
    <>
      <ControlButton onClick={player.toggle} label={player.playing ? "Pause" : "Play"} tone={tone}>
        <Icon name={player.playing ? "pause" : "play"} className="size-3.5" />
      </ControlButton>
      <ControlButton onClick={player.restart} label="Restart sync" tone={tone}>
        <Icon name="restart" className="size-3.5" />
      </ControlButton>
      <ControlButton onClick={player.cycleAudio} label={audioLabel} active={player.audio !== "off"} title="Cycle clip audio: off, Cut A, Cut B" tone={tone}>
        <Icon name={player.audio === "off" ? "volume-off" : "volume"} className="size-3.5" />
      </ControlButton>
      {narrator ? (
        <ControlButton
          onClick={narrator.toggle}
          label={narrator.failed ? "Narrator unavailable" : "Narrator"}
          active={narrator.playing}
          disabled={narrator.failed}
          title="Inworld TTS-2 Flash voiceover"
          tone={tone}
        >
          {narrator.playing ? <Waveform active className="h-3" /> : <Icon name="narrator" className="size-3.5" />}
        </ControlButton>
      ) : null}
    </>
  );
}

"use client";

import { useState } from "react";
import type { DualPlayer } from "@/hooks/useDualPlayer";
import type { Narrator } from "@/hooks/useNarrator";
import type { Side } from "@/types/swarm";
import { formatCriticScore } from "@/lib/pricing";
import { Icon } from "@/components/icons";
import { CopyChip } from "@/components/ui/CopyChip";
import { MediaSlate } from "@/components/ui/MediaSlate";
import { Waveform } from "@/components/ui/Waveform";

export interface Reel {
  src: string;
  poster?: string;
}

export interface RevealInfo {
  tone: "gold" | "cyan";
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
  const ring = reveal ? (reveal.tone === "gold" ? "ring-gold/70 shadow-[0_0_60px_-12px_rgba(245,166,35,0.55)]" : "ring-cyan/50 shadow-[0_0_50px_-16px_rgba(125,211,252,0.45)]") : "ring-white/10";
  return (
    <div className={`relative aspect-video overflow-hidden rounded-xl bg-black ring-1 transition-shadow duration-700 ${ring}`}>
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
      <div className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between gap-2 bg-gradient-to-b from-black/70 to-transparent p-3">
        {reveal ? (
          <span
            key="revealed"
            className={`animate-flip rounded-md px-2.5 py-1 font-mono text-[11px] font-semibold tracking-wider sm:text-xs ${
              reveal.tone === "gold" ? "bg-gold text-black" : "bg-cyan text-black"
            }`}
          >
            {reveal.badge}
          </span>
        ) : (
          <span className="rounded-md border border-white/20 bg-black/50 px-2.5 py-1 font-mono text-xs font-semibold tracking-[0.3em] text-white">CUT {side}</span>
        )}
        {picked ? <span className="rounded-md bg-white/90 px-2 py-1 font-mono text-[10px] font-bold tracking-widest text-black">YOUR PICK</span> : null}
      </div>
      <span className="tabular pointer-events-none absolute bottom-2.5 right-3 rounded bg-black/60 px-1.5 py-0.5 font-mono text-[10px] text-neutral-300">{timecode(time)}</span>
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
      <div className="grid gap-4 md:grid-cols-2 md:gap-5">
        {SIDES.map((side) => {
          const info = reveal?.[side] ?? null;
          return (
            <div key={side} className="flex flex-col">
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
                <div
                  className={`animate-rise mt-3 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl border px-4 py-3 ${
                    info.tone === "gold" ? "border-gold/30 bg-gold/[0.06]" : "border-cyan/25 bg-cyan/[0.05]"
                  }`}
                >
                  <span className="min-w-0 flex-1 truncate text-sm text-neutral-200">{info.byline}</span>
                  {typeof info.score === "number" ? (
                    <span className={`font-mono text-xs ${info.tone === "gold" ? "text-gold-soft" : "text-cyan"}`}>critic {formatCriticScore(info.score)}</span>
                  ) : null}
                  {info.requestId ? <CopyChip value={info.requestId} /> : null}
                  {info.onInspect ? (
                    <button type="button" onClick={info.onInspect} className="font-mono text-[11px] text-neutral-400 underline-offset-4 hover:text-white hover:underline">
                      inspect
                    </button>
                  ) : null}
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => onVote(side)}
                  className="group mt-3 flex w-full items-center justify-between gap-3 rounded-xl border border-white/10 bg-white/[0.03] px-5 py-4 text-left transition duration-150 hover:-translate-y-0.5 hover:border-gold/60 hover:bg-gold/[0.07] hover:shadow-[0_12px_40px_-16px_rgba(245,166,35,0.6)] active:translate-y-0 active:scale-[0.99]"
                >
                  <span className="text-lg font-semibold tracking-tight text-white sm:text-xl">
                    Cut {side} cost <span className="font-mono text-gold-soft">{voteAmount}</span>
                  </span>
                  {hideKeyHints ? null : (
                    <span className="hidden items-center gap-1 sm:flex">
                      <kbd className="rounded border border-white/15 bg-black/40 px-1.5 py-0.5 font-mono text-[11px] text-neutral-400">{side}</kbd>
                      <kbd className="rounded border border-white/15 bg-black/40 px-1.5 py-0.5 font-mono text-[11px] text-neutral-400">{side === "A" ? "←" : "→"}</kbd>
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

function ControlButton({ onClick, label, children, active = false, disabled = false, title }: { onClick: () => void; label: string; children: React.ReactNode; active?: boolean; disabled?: boolean; title?: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      title={title ?? label}
      className={`inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-xs font-medium transition disabled:cursor-not-allowed disabled:opacity-40 ${
        active ? "border-gold/50 bg-gold/10 text-gold-soft" : "border-white/10 bg-white/[0.03] text-neutral-300 hover:border-white/25 hover:text-white"
      }`}
    >
      {children}
      <span>{label}</span>
    </button>
  );
}

function ControlBar({ player, narrator, hideKeyHints }: { player: DualPlayer; narrator: Narrator | null; hideKeyHints: boolean }) {
  const audioLabel = player.audio === "off" ? "Clip audio off" : `Audio: Cut ${player.audio}`;
  return (
    <div className="mt-4 flex flex-wrap items-center gap-2 rounded-xl border border-white/[0.07] bg-panel/60 p-2">
      <ControlButton onClick={player.toggle} label={player.playing ? "Pause both" : "Play both"}>
        <Icon name={player.playing ? "pause" : "play"} />
      </ControlButton>
      <ControlButton onClick={player.restart} label="Restart in sync">
        <Icon name="restart" />
      </ControlButton>
      <ControlButton onClick={player.cycleAudio} label={audioLabel} active={player.audio !== "off"} title="Cycle clip audio: off, Cut A, Cut B">
        <Icon name={player.audio === "off" ? "volume-off" : "volume"} />
      </ControlButton>
      {narrator ? (
        <ControlButton
          onClick={narrator.toggle}
          label={narrator.failed ? "Narrator unavailable" : narrator.playing ? "Narrator playing" : "Play narrator"}
          active={narrator.playing}
          disabled={narrator.failed}
          title="Inworld TTS-2 Flash voiceover"
        >
          {narrator.playing ? <Waveform active /> : <Icon name="narrator" />}
        </ControlButton>
      ) : null}
      {hideKeyHints ? null : (
        <div className="ml-auto hidden items-center gap-3 pr-2 font-mono text-[10px] uppercase tracking-wider text-neutral-500 lg:flex">
          <span>
            <kbd className="text-neutral-300">A</kbd>/<kbd className="text-neutral-300">B</kbd> vote
          </span>
          <span>
            <kbd className="text-neutral-300">Space</kbd> play
          </span>
          <span>
            <kbd className="text-neutral-300">N</kbd> next
          </span>
        </div>
      )}
    </div>
  );
}

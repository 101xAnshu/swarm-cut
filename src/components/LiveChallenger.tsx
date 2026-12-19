"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type { ApiError, ChallengerResponse, HealthResponse, LiveResolution, StatusItem } from "@/types/live";
import type { Side } from "@/types/swarm";
import { BRIEF_MAX, BRIEF_MIN } from "@/lib/validation";
import { formatUsd, videoCostUsd } from "@/lib/pricing";
import { readJson, removeKey, writeJson } from "@/lib/client/storage";
import { useDualPlayer } from "@/hooks/useDualPlayer";
import { useNarrator } from "@/hooks/useNarrator";
import type { LiveStatus } from "@/components/Header";
import { Icon } from "@/components/icons";
import { CopyChip } from "@/components/ui/CopyChip";
import { Waveform } from "@/components/ui/Waveform";
import { Dot, StudioMark, buttonClass } from "@/components/ui/Studio";
import { PlaybackControls, ScreeningStage, type Reel, type RevealInfo } from "@/components/ScreeningDeck";

const PRESETS = [
  "A paper crane escapes a thunderstorm over neon Tokyo",
  "A snail wins the Monaco Grand Prix in slow motion",
  "A cat astronaut plants a flag on a cheese moon",
];

const STORAGE_KEY = "swarmcut:live:v1";
const POLL_MS = 5000;
const GIVE_UP_MS = 15 * 60 * 1000;
const SWARM_SIZE = 2;

type Stored = { duel: ChallengerResponse; statuses: Record<string, StatusItem>; vote: Side | null };
type StageState = "waiting" | "active" | "done" | "failed" | "skipped";

const other = (s: Side): Side => (s === "A" ? "B" : "A");

function StageRow({ n, title, detail, state, children }: { n: number; title: string; detail?: string; state: StageState; children?: React.ReactNode }) {
  const dot =
    state === "done"
      ? "bg-vermilion"
      : state === "active"
        ? "animate-pulse-dot bg-vermilion"
        : state === "failed"
          ? "bg-white"
          : "bg-white/20";
  return (
    <li className="flex gap-4 border-b border-white/[0.08] py-3.5 first:pt-0 last:border-b-0 last:pb-0">
      <span className="tabular w-5 shrink-0 pt-[3px] font-mono text-[11.5px] text-white/40">{String(n).padStart(2, "0")}</span>
      <div className="min-w-0 flex-1">
        <p className={`flex items-start gap-2.5 text-[14px] font-medium leading-[1.4] tracking-[-0.015em] ${state === "waiting" || state === "skipped" ? "text-white/45" : "text-white"}`}>
          <span aria-hidden="true" className={`mt-[0.5em] size-[5px] shrink-0 rounded-full ${dot}`} />
          {title}
          {state === "failed" ? <span className="font-mono text-[11.5px] font-normal text-vermilion">failed</span> : null}
        </p>
        {detail ? <p className="mt-1 pl-[15px] font-mono text-[12px] leading-[1.55] text-ash">{detail}</p> : null}
        {children ? <div className="pl-[15px]">{children}</div> : null}
      </div>
    </li>
  );
}

function JobChip({ label, item }: { label: string; item: StatusItem | undefined }) {
  const status = item?.status ?? "queued";
  const color = status === "success" ? "text-white" : status === "failed" ? "text-vermilion" : "text-ash";
  return (
    <span className="inline-flex items-center gap-1.5 rounded-md border border-white/10 px-1.5 py-0.5 font-mono text-[11px] text-white/50">
      <span>{label}</span>
      <span className={color}>{item?.rawStatus ?? "submitted"}</span>
    </span>
  );
}

/**
 * Live Challenger body for the dark modal. It stays mounted while the modal is closed so a
 * rendering duel keeps polling; `active` pauses its reels whenever the modal is hidden.
 */
export function LiveChallenger({ active, onStatus }: { active: boolean; onStatus?: (status: LiveStatus) => void }) {
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [brief, setBrief] = useState("");
  const [ownKey, setOwnKey] = useState(false);
  const [apiKey, setApiKey] = useState("");
  const [resolution, setResolution] = useState<LiveResolution>("720P");
  const [duel, setDuel] = useState<ChallengerResponse | null>(null);
  const [statuses, setStatuses] = useState<Record<string, StatusItem>>({});
  const [vote, setVote] = useState<Side | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pollNote, setPollNote] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [pollTick, setPollTick] = useState(0);
  const [now, setNow] = useState(() => Date.now());
  const [showSetup, setShowSetup] = useState(false);
  const player = useDualPlayer();

  const loadHealth = useCallback(() => {
    fetch("/api/health", { cache: "no-store" })
      .then((r) => (r.ok ? (r.json() as Promise<HealthResponse>) : null))
      .then((h) => h && setHealth(h))
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    loadHealth();
    const stored = readJson<Stored | null>("local", STORAGE_KEY, null);
    if (stored?.duel && Date.now() - Date.parse(stored.duel.createdAt) < GIVE_UP_MS * 2) {
      setDuel(stored.duel);
      setStatuses(stored.statuses ?? {});
      setVote(stored.vote ?? null);
    }
  }, [loadHealth]);

  useEffect(() => {
    if (active) loadHealth();
  }, [active, loadHealth]);

  useEffect(() => {
    if (duel) writeJson("local", STORAGE_KEY, { duel, statuses, vote } satisfies Stored);
  }, [duel, statuses, vote]);

  const ids = useMemo(
    () => (duel ? [duel.soloRequestId, ...duel.swarmRequestIds, duel.narrationRequestId].filter((id): id is string => Boolean(id)) : []),
    [duel],
  );
  const pendingKey = ids.filter((id) => statuses[id]?.status !== "success" && statuses[id]?.status !== "failed").join(",");
  const timedOut = duel ? now - Date.parse(duel.createdAt) > GIVE_UP_MS : false;

  useEffect(() => {
    if (!duel || !pendingKey || timedOut) return;
    if (duel.mode === "byok" && !apiKey.trim()) {
      setPollNote("Paste the same GMI key below to resume checking this duel.");
      return;
    }
    let cancelled = false;
    const timer = window.setTimeout(
      async () => {
        try {
          const res = await fetch(`/api/challenger/status?ids=${pendingKey}`, {
            cache: "no-store",
            headers: duel.mode === "byok" ? { "x-gmi-api-key": apiKey.trim() } : undefined,
          });
          const data = (await res.json()) as { items?: StatusItem[] } & Partial<ApiError>;
          if (cancelled) return;
          if (!res.ok || !data.items) {
            setPollNote(data.error ?? "Status check failed; retrying.");
          } else {
            setPollNote(null);
            setStatuses((prev) => {
              const next = { ...prev };
              for (const item of data.items!) next[item.requestId] = item;
              return next;
            });
          }
        } catch {
          if (!cancelled) setPollNote("Network hiccup; retrying.");
        } finally {
          if (!cancelled) setPollTick((t) => t + 1);
        }
      },
      pollTick === 0 ? 1500 : POLL_MS,
    );
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [duel, pendingKey, apiKey, pollTick, timedOut]);

  useEffect(() => {
    if (!duel || !pendingKey) return;
    const t = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, [duel, pendingKey]);

  const solo = duel?.soloRequestId ? statuses[duel.soloRequestId] : undefined;
  const swarm = duel?.directorMeta.map((d) => (d.requestId ? statuses[d.requestId] : undefined)) ?? [];
  const leadIndex = (() => {
    if (!duel) return -1;
    if (swarm[duel.leadIndex]?.status === "success") return duel.leadIndex;
    return swarm.findIndex((s) => s?.status === "success");
  })();
  const lead = leadIndex >= 0 ? swarm[leadIndex] : undefined;
  const ready = Boolean(solo?.status === "success" && solo.videoUrl && lead?.videoUrl);
  const swarmSettled = swarm.length > 0 && swarm.every((s, i) => !duel?.directorMeta[i]?.requestId || s?.status === "success" || s?.status === "failed");
  const failed = Boolean(duel) && !ready && (solo?.status === "failed" || !duel?.soloRequestId || (swarmSettled && leadIndex === -1));
  const narrationUrl = duel?.narrationUrl ?? (duel?.narrationRequestId ? (statuses[duel.narrationRequestId]?.audioUrl ?? null) : null);
  const narrationState: StageState = !duel
    ? "waiting"
    : narrationUrl
      ? "done"
      : duel.narrationRequestId
        ? statuses[duel.narrationRequestId]?.status === "failed"
          ? "failed"
          : "active"
        : "skipped";
  const narrator = useNarrator(narrationUrl);

  const clipPrice = videoCostUsd(ownKey ? resolution : "480P");
  const plannedTotal = clipPrice * (1 + SWARM_SIZE);
  const briefLen = brief.trim().length;
  const sponsoredBlocked = !ownKey && health !== null && !health.sponsoredAvailable;
  const canStart = !submitting && briefLen >= BRIEF_MIN && briefLen <= BRIEF_MAX && (!ownKey || apiKey.trim().length >= 16) && !sponsoredBlocked && health?.liveChallengerEnabled !== false;
  const busy = Boolean(duel) && !ready && !failed && !timedOut;
  const status: LiveStatus = busy ? "rendering" : ready && !vote ? "ready" : "idle";
  const showDuel = ready && !showSetup;

  useEffect(() => {
    onStatus?.(status);
  }, [status, onStatus]);

  const { play, pause } = player;
  const { stop: stopNarrator } = narrator;
  useEffect(() => {
    if (active && showDuel) play();
    else {
      pause();
      stopNarrator();
    }
  }, [active, showDuel, play, pause, stopNarrator]);

  async function start() {
    if (!canStart) return;
    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch("/api/challenger", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...(ownKey ? { "x-gmi-api-key": apiKey.trim() } : {}) },
        body: JSON.stringify({ brief: brief.trim(), resolution: ownKey ? resolution : "480P" }),
      });
      const data = (await res.json()) as ChallengerResponse & Partial<ApiError>;
      if (!res.ok) {
        const wait = data.retryAfterSec ? ` Try again in ${Math.ceil(data.retryAfterSec / 60)} min.` : "";
        setError(`${data.error ?? "Could not start the duel."}${wait}`);
        return;
      }
      setDuel(data);
      setStatuses({});
      setVote(null);
      setPollTick(0);
      setPollNote(null);
      setShowSetup(false);
      setNow(Date.now());
      loadHealth();
    } catch {
      setError("Network error. Nothing was charged.");
    } finally {
      setSubmitting(false);
    }
  }

  function reset() {
    setDuel(null);
    setStatuses({});
    setVote(null);
    setError(null);
    setPollNote(null);
    setShowSetup(false);
    removeKey("local", STORAGE_KEY);
  }

  const elapsed = duel ? Math.max(0, Math.floor((now - Date.parse(duel.createdAt)) / 1000)) : 0;
  const swarmSide: Side = duel?.swarmSide ?? "B";
  const reels = ready
    ? ({ [swarmSide]: { src: lead!.videoUrl!, poster: lead!.thumbnailUrl ?? undefined }, [other(swarmSide)]: { src: solo!.videoUrl!, poster: solo!.thumbnailUrl ?? undefined } } as Record<Side, Reel>)
    : null;
  const leadMeta = duel && leadIndex >= 0 ? duel.directorMeta[leadIndex] : undefined;
  const swarmCount = duel?.swarmRequestIds.length ?? SWARM_SIZE;
  const reveal =
    vote && duel && leadMeta
      ? ({
          [swarmSide]: {
            tone: "swarm",
            tag: `${formatUsd(duel.costSwarm)} swarm`,
            badge: `${formatUsd(duel.costSwarm)} swarm · ${swarmCount} directors`,
            byline: `${leadMeta.name} · ${leadMeta.lensStyle}`,
            requestId: leadMeta.requestId ?? undefined,
          },
          [other(swarmSide)]: {
            tone: "solo",
            tag: `${formatUsd(duel.costSolo)} solo`,
            badge: `${formatUsd(duel.costSolo)} solo · 1 take`,
            byline: "Solo director · raw brief",
            requestId: duel.soloRequestId ?? undefined,
          },
        } as Record<Side, RevealInfo>)
      : null;

  const sponsoredPrice = formatUsd(videoCostUsd("480P") * (1 + SWARM_SIZE));
  const liveArticles = duel ? 2 + duel.directorMeta.length : 0;

  return (
    <div className="relative">
      <div className="relative overflow-hidden border-b border-white/[0.09]">
        <div aria-hidden="true" className="obsidian-grid pointer-events-none absolute inset-0" />
        <div className="relative flex flex-wrap items-end justify-between gap-x-8 gap-y-2 pb-5 pl-5 pr-14 pt-6 sm:pl-7 sm:pr-16">
          <div className="min-w-0">
            <div className="flex items-center gap-3">
              <StudioMark ink="#ffffff" className="size-5 shrink-0" />
              <h2 className="text-[24px] font-medium leading-[1.1] tracking-[-0.035em] text-white sm:text-[28px]">Run your own blind duel</h2>
            </div>
            <p className="mt-2.5 max-w-[600px] font-mono text-[12px] leading-[1.6] text-ash">
              Write one line. DeepSeek-V4.1-Flash hires {SWARM_SIZE} directors, wan3.0-video renders their takes next to a solo take of your raw brief, and you
              judge blind. Sponsored runs cost <span className="text-vermilion">{sponsoredPrice}</span>.
            </p>
          </div>
          {health ? (
            <p className="tabular shrink-0 font-mono text-[12px] text-white/45">
              {health.liveChallengerEnabled ? (
                <>
                  <span className={health.sponsoredAvailable ? "text-white" : undefined}>{health.remainingSponsoredRuns}</span>/{health.maxSponsoredRuns} sponsored runs left
                </>
              ) : (
                "Live runs are paused"
              )}
            </p>
          ) : null}
        </div>
      </div>

      {showDuel && duel && reels ? (
        <div className="animate-rise">
          <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 border-b border-white/[0.09] px-5 py-4 sm:px-7">
            <div className="min-w-0">
              <p className="truncate text-[16px] font-medium tracking-[-0.02em] text-white">“{duel.brief}”</p>
              {vote ? (
                <p className="mt-1 flex items-center gap-2 font-mono text-[12px] text-ash">
                  <span aria-hidden="true" className={`size-[5px] rounded-full ${vote === swarmSide ? "bg-vermilion" : "bg-white"}`} />
                  {vote === swarmSide ? "You spotted the swarm." : "The solo take fooled you."}
                </p>
              ) : (
                <p className="mt-1 font-mono text-[12px] text-ash">
                  Which cut cost {formatUsd(duel.costSwarm)} across {swarmCount} directors?
                </p>
              )}
            </div>
            <div className="flex shrink-0 gap-2">
              <button type="button" onClick={() => setShowSetup(true)} className={buttonClass.ghostDarkSm}>
                Pipeline
              </button>
              <button type="button" onClick={reset} className={buttonClass.ghostDarkSm}>
                New brief
              </button>
            </div>
          </div>
          <ScreeningStage
            player={player}
            reels={reels}
            reveal={reveal}
            picked={vote}
            onVote={(s) => setVote((v) => v ?? s)}
            voteAmount={formatUsd(duel.costSwarm)}
            resetKey={duel.duelId}
            tone="dark"
            keyHints={false}
          />
          <div className="flex flex-wrap items-center gap-1 border-t border-white/[0.09] px-3 py-1.5 sm:px-5">
            <PlaybackControls player={player} narrator={narrationUrl ? narrator : null} tone="dark" />
          </div>

          {vote ? (
            <div className="grid gap-px border-t border-white/[0.09] bg-white/[0.09] md:grid-cols-2">
              <article className="flex flex-col bg-ink px-5 py-5 sm:px-7">
                <h4 className="text-[16px] font-medium tracking-[-0.025em] text-white">Solo · {formatUsd(duel.costSolo)}</h4>
                <p className="mt-0.5 font-mono text-[11.5px] text-white/45">Raw brief · 1 take</p>
                <p className="mt-3 flex-1 font-mono text-[12.5px] leading-[1.6] text-ash">{duel.soloPrompt}</p>
                {duel.soloRequestId ? <CopyChip value={duel.soloRequestId} tone="dark" className="mt-4 self-start" /> : null}
              </article>
              {duel.directorMeta.map((d, i) => (
                <article key={d.name + i} className="wash flex flex-col bg-ink px-5 py-5 sm:px-7" data-wash={i === leadIndex ? "on" : undefined}>
                  <h4 className="text-[16px] font-medium tracking-[-0.025em] text-white">
                    {d.name} <span className="text-white/45">· director {i + 1}</span>
                  </h4>
                  <p className="mt-0.5 flex items-center gap-2 font-mono text-[11.5px] text-white/45">
                    {d.lensStyle}
                    {i === leadIndex ? (
                      <span className="inline-flex items-center gap-1.5 text-vermilion">
                        <Dot />
                        Screened cut
                      </span>
                    ) : null}
                  </p>
                  <p className="mt-3 flex-1 font-mono text-[12.5px] leading-[1.6] text-ash">{d.prompt}</p>
                  {i !== leadIndex && swarm[i]?.videoUrl ? (
                    <video src={swarm[i]!.videoUrl!} controls loop playsInline muted className="mt-4 aspect-video w-full border border-white/10 bg-black" />
                  ) : null}
                  {d.requestId ? <CopyChip value={d.requestId} tone="dark" className="mt-4 self-start" /> : null}
                </article>
              ))}
              <article className={`flex flex-col bg-ink px-5 py-5 sm:px-7 ${liveArticles % 2 === 1 ? "md:col-span-2" : ""}`}>
                <h4 className="text-[16px] font-medium tracking-[-0.025em] text-white">Narration</h4>
                <p className="mt-0.5 font-mono text-[11.5px] text-white/45">inworld-tts-2-flash · Alaric</p>
                <blockquote className="mt-3 flex-1 text-[17px] font-medium leading-[1.35] tracking-[-0.02em] text-white">“{duel.narrationText}”</blockquote>
                <div className="mt-4 flex flex-wrap items-center gap-3">
                  <button type="button" onClick={narrator.toggle} disabled={!narrationUrl || narrator.failed} className={buttonClass.ghostDarkSm}>
                    <Icon name={narrator.playing ? "pause" : "play"} className="size-3" />
                    {narrationUrl && !narrator.failed ? (narrator.playing ? "Pause" : "Play") : "Not ready"}
                  </button>
                  <Waveform active={narrator.playing} className={`h-3 ${narrator.playing ? "text-vermilion" : "text-white/40"}`} />
                  <span className="ml-auto font-mono text-[11.5px] text-white/45">
                    Total charged · {formatUsd(duel.costTotal)} ({duel.mode === "sponsored" ? "sponsored" : "your key"})
                  </span>
                </div>
              </article>
            </div>
          ) : null}
        </div>
      ) : (
        <div className="grid gap-px bg-white/[0.09] lg:grid-cols-[1.15fr_1fr]">
          <form
            className="bg-ink p-5 sm:p-7"
            onSubmit={(e) => {
              e.preventDefault();
              void start();
            }}
          >
            <label htmlFor="live-brief" className="text-[14px] font-medium tracking-[-0.015em] text-white">
              Your one-line brief
            </label>
            <div className="mt-2 flex items-center gap-3 border-b border-white/20 transition-colors focus-within:border-white/70">
              <span aria-hidden="true" className="size-[5px] shrink-0 rounded-full bg-vermilion" />
              <input
                id="live-brief"
                value={brief}
                maxLength={BRIEF_MAX}
                onChange={(e) => setBrief(e.target.value)}
                placeholder="A tiny yellow robot switches off the moon"
                className="w-full bg-transparent py-3 text-[16px] tracking-[-0.01em] text-white placeholder:text-white/35 focus:outline-none"
                autoComplete="off"
              />
              <span className={`tabular shrink-0 font-mono text-[11.5px] ${briefLen > BRIEF_MAX - 10 ? "text-vermilion" : "text-white/40"}`}>
                {briefLen}/{BRIEF_MAX}
              </span>
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              {PRESETS.map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setBrief(p)}
                  className="rounded-md border border-white/[0.12] px-2.5 py-1 text-left font-mono text-[11.5px] text-ash transition-colors hover:border-white/35 hover:text-white"
                >
                  {p}
                </button>
              ))}
            </div>

            <fieldset className="mt-6">
              <legend className="text-[14px] font-medium tracking-[-0.015em] text-white">Who pays</legend>
              <div className="mt-2.5 grid gap-2 sm:grid-cols-2">
                {[
                  { own: false, title: "Sponsored", sub: `480P · 1 vs ${SWARM_SIZE} · ${sponsoredPrice}` },
                  { own: true, title: "Your GMI key", sub: `${resolution} · 1 vs ${SWARM_SIZE} · ${formatUsd(videoCostUsd(resolution) * (1 + SWARM_SIZE))}` },
                ].map((o) => {
                  const on = ownKey === o.own;
                  return (
                    <button
                      key={o.title}
                      type="button"
                      aria-pressed={on}
                      onClick={() => setOwnKey(o.own)}
                      className={`rounded-lg border px-4 py-2.5 text-left transition-colors ${on ? "border-white/60 bg-white/[0.06]" : "border-white/[0.12] hover:border-white/30"}`}
                    >
                      <span className="flex items-center gap-2 text-[14px] font-medium tracking-[-0.015em] text-white">
                        <span aria-hidden="true" className={`size-[5px] rounded-full ${on ? "bg-vermilion" : "bg-white/25"}`} />
                        {o.title}
                      </span>
                      <span className="mt-0.5 block pl-[13px] font-mono text-[11.5px] text-ash">{o.sub}</span>
                    </button>
                  );
                })}
              </div>
            </fieldset>

            {ownKey ? (
              <div className="mt-4 grid gap-3 sm:grid-cols-[1fr_auto] sm:items-start">
                <div>
                  <label htmlFor="live-key" className="sr-only">
                    GMI Cloud API key
                  </label>
                  <input
                    id="live-key"
                    type="password"
                    value={apiKey}
                    onChange={(e) => setApiKey(e.target.value)}
                    placeholder="GMI Cloud API key"
                    autoComplete="off"
                    spellCheck={false}
                    className="w-full border-b border-white/20 bg-transparent py-2.5 font-mono text-[13px] text-white placeholder:text-white/35 focus:border-white/70 focus:outline-none"
                  />
                  <p className="mt-2 font-mono text-[11.5px] leading-[1.55] text-white/45">Sent with each request to GMI Cloud and kept only in this tab’s memory. Never stored or logged.</p>
                </div>
                <select
                  aria-label="Resolution"
                  value={resolution}
                  onChange={(e) => setResolution(e.target.value === "480P" ? "480P" : "720P")}
                  className="h-10 rounded-lg border border-white/15 bg-ink px-3 font-mono text-[12.5px] text-white [color-scheme:dark] focus:border-white/50 focus:outline-none"
                >
                  <option value="720P">720P · $0.10/s</option>
                  <option value="480P">480P · $0.05/s</option>
                </select>
              </div>
            ) : null}

            <dl className="mt-6 font-mono text-[12px] text-ash">
              <div className="flex justify-between gap-4 border-t border-white/[0.08] py-2">
                <dt>Solo · 1 take</dt>
                <dd className="tabular">{formatUsd(clipPrice)}</dd>
              </div>
              <div className="flex justify-between gap-4 border-t border-white/[0.08] py-2">
                <dt>
                  Mini-swarm · {SWARM_SIZE} directors × {formatUsd(clipPrice)}
                </dt>
                <dd className="tabular">{formatUsd(clipPrice * SWARM_SIZE)}</dd>
              </div>
            </dl>

            {sponsoredBlocked ? <p className="mt-3 font-mono text-[12px] text-vermilion">{health?.sponsoredUnavailableReason} Switch to your own GMI key to run it.</p> : null}
            {error ? (
              <p role="alert" className="mt-3 font-mono text-[12px] text-vermilion">
                {error}
              </p>
            ) : null}

            <div className="mt-1 flex flex-wrap items-center justify-between gap-x-4 gap-y-3 border-t border-white/[0.08] pt-4">
              <span className="tabular font-mono text-[12px] text-white">
                Video total · {ownKey ? resolution : "480P"} × 5s · {formatUsd(plannedTotal)}
              </span>
              <button type="submit" disabled={!canStart || busy} className={buttonClass.inverse}>
                {submitting ? "Casting directors…" : busy ? "Rendering…" : "Run duel"}
                {!submitting && !busy ? <Icon name="arrow-right" className="size-3.5" /> : null}
              </button>
            </div>
          </form>

          <div className="flex flex-col bg-ink p-5 sm:p-7">
            <div className="flex items-baseline justify-between gap-4">
              <p className="text-[14px] font-medium tracking-[-0.015em] text-white">Pipeline</p>
              {duel ? (
                <span className="tabular font-mono text-[11.5px] text-white/45">
                  {Math.floor(elapsed / 60)}:{String(elapsed % 60).padStart(2, "0")} elapsed
                </span>
              ) : null}
            </div>
            {duel ? (
              <p className="mt-2 font-mono text-[12.5px] leading-[1.6] text-ash">“{duel.brief}”</p>
            ) : (
              <p className="mt-2 font-mono text-[12.5px] leading-[1.6] text-white/45">Start a duel to watch each GMI Cloud stage report in. You can close this window while it renders.</p>
            )}
            <ol className="mt-5">
              <StageRow
                n={1}
                title="DeepSeek-V4.1-Flash writing director scripts"
                state={submitting ? "active" : duel ? "done" : "waiting"}
                detail={duel ? (duel.scriptSource === "deepseek" ? duel.directorMeta.map((d) => d.name).join(" · ") : "Model reply was unusable; built-in director templates stepped in.") : undefined}
              />
              <StageRow
                n={2}
                title="wan3.0-video rendering solo and swarm takes"
                state={!duel ? "waiting" : ready ? "done" : failed || timedOut ? "failed" : "active"}
                detail={duel ? `${duel.resolution} · 5s each · usually 1–4 minutes` : undefined}
              >
                {duel ? (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    <JobChip label="solo" item={solo} />
                    {duel.directorMeta.map((d, i) => (
                      <JobChip
                        key={d.name + i}
                        label={`dir ${i + 1}`}
                        item={swarm[i] ?? (d.requestId ? undefined : { requestId: "", status: "failed", rawStatus: "rejected", videoUrl: null, thumbnailUrl: null, audioUrl: null })}
                      />
                    ))}
                  </div>
                ) : null}
              </StageRow>
              <StageRow n={3} title="Inworld TTS-2 Flash narration" state={narrationState} detail={duel ? `Voice: Alaric · ${duel.narrationText.length} chars` : undefined} />
              <StageRow n={4} title="Blind A/B ready" state={ready ? "done" : failed || timedOut ? "failed" : "waiting"} />
            </ol>
            {pollNote ? <p className="mt-4 font-mono text-[12px] text-ash">{pollNote}</p> : null}
            {failed || timedOut ? (
              <p className="mt-4 font-mono text-[12px] text-vermilion">
                {timedOut ? "Rendering took longer than 15 minutes, so this page stopped checking." : "A render failed on GMI Cloud, so this duel cannot be judged."}
              </p>
            ) : null}
            {duel && (ready || failed || timedOut) ? (
              <div className="mt-6 flex flex-wrap gap-2">
                {ready ? (
                  <button type="button" onClick={() => setShowSetup(false)} className={buttonClass.inverse}>
                    Watch your duel
                    <Icon name="arrow-right" className="size-3.5" />
                  </button>
                ) : null}
                <button type="button" onClick={reset} className={buttonClass.ghostDark}>
                  Clear and start another
                </button>
              </div>
            ) : null}
          </div>
        </div>
      )}
    </div>
  );
}

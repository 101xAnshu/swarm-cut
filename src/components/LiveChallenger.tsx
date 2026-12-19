"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type { ApiError, ChallengerResponse, HealthResponse, LiveResolution, StatusItem } from "@/types/live";
import type { Side } from "@/types/swarm";
import { BRIEF_MAX, BRIEF_MIN } from "@/lib/validation";
import { formatUsd, videoCostUsd } from "@/lib/pricing";
import { readJson, removeKey, writeJson } from "@/lib/client/storage";
import { useDualPlayer } from "@/hooks/useDualPlayer";
import { useNarrator } from "@/hooks/useNarrator";
import { Icon } from "@/components/icons";
import { CopyChip } from "@/components/ui/CopyChip";
import { Waveform } from "@/components/ui/Waveform";
import { SectionHeading } from "@/components/RevealDetails";
import { ScreeningDeck, type Reel, type RevealInfo } from "@/components/ScreeningDeck";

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
      ? "bg-gold border-gold"
      : state === "active"
        ? "border-gold-soft animate-pulse-dot bg-gold/30"
        : state === "failed"
          ? "bg-fooled border-fooled"
          : "border-white/20 bg-transparent";
  return (
    <li className="relative flex gap-4 pb-6 last:pb-0">
      <span className={`mt-1 size-3 shrink-0 rounded-full border ${dot}`} />
      <div className="min-w-0 flex-1">
        <p className={`text-sm font-medium ${state === "waiting" || state === "skipped" ? "text-neutral-500" : "text-white"}`}>
          <span className="mr-2 font-mono text-[11px] text-neutral-500">{n}.</span>
          {title}
        </p>
        {detail ? <p className="mt-0.5 text-xs text-neutral-400">{detail}</p> : null}
        {children}
      </div>
    </li>
  );
}

function JobChip({ label, item }: { label: string; item: StatusItem | undefined }) {
  const status = item?.status ?? "queued";
  const color = status === "success" ? "text-emerald-400" : status === "failed" ? "text-fooled" : "text-gold-soft";
  return (
    <span className="inline-flex items-center gap-1.5 rounded-md border border-white/10 bg-black/30 px-2 py-1 font-mono text-[10px] text-neutral-400">
      <span className="text-neutral-300">{label}</span>
      <span className={color}>{item?.rawStatus ?? "submitted"}</span>
    </span>
  );
}

export function LiveChallenger() {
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
            tone: "gold",
            badge: `${formatUsd(duel.costSwarm)} · ${swarmCount} DIRECTORS · BEST OF ${swarmCount}`,
            byline: `${leadMeta.name} · ${leadMeta.lensStyle}`,
            requestId: leadMeta.requestId ?? undefined,
          },
          [other(swarmSide)]: {
            tone: "cyan",
            badge: `${formatUsd(duel.costSolo)} · 1 DIRECTOR · 1 TAKE`,
            byline: "Solo director · raw brief",
            requestId: duel.soloRequestId ?? undefined,
          },
        } as Record<Side, RevealInfo>)
      : null;

  return (
    <section id="live" aria-labelledby="live-heading" className="mt-24 scroll-mt-24 border-t border-white/[0.06] pt-14">
      <SectionHeading id="live-heading" kicker="Live Challenger · runs on GMI Cloud" title="Bring your own brief.">
        {health ? (
          <span className="rounded-full border border-white/10 px-3 py-1.5 font-mono text-[11px] text-neutral-400">
            {health.liveChallengerEnabled ? (
              <>
                <span className={health.sponsoredAvailable ? "text-gold-soft" : "text-neutral-500"}>{health.remainingSponsoredRuns}</span>/{health.maxSponsoredRuns} sponsored runs left
              </>
            ) : (
              "Live runs paused"
            )}
          </span>
        ) : null}
      </SectionHeading>
      <p className="-mt-2 mb-6 max-w-2xl text-sm text-neutral-400">
        Write one line. DeepSeek-V4.1-Flash hires {SWARM_SIZE} directors, wan3.0-video renders their takes next to a solo take of your raw brief, Inworld voices a
        narration, and you judge the result blind.
      </p>

      <div className="grid gap-5 lg:grid-cols-[1.15fr_1fr]">
        <form
          className="rounded-2xl border border-white/[0.08] bg-panel/60 p-5"
          onSubmit={(e) => {
            e.preventDefault();
            void start();
          }}
        >
          <label htmlFor="live-brief" className="font-mono text-[11px] uppercase tracking-[0.25em] text-neutral-500">
            Your one-line brief
          </label>
          <div className="mt-2 flex items-center gap-2 rounded-xl border border-white/10 bg-black/40 px-3 focus-within:border-gold/50">
            <input
              id="live-brief"
              value={brief}
              maxLength={BRIEF_MAX}
              onChange={(e) => setBrief(e.target.value)}
              placeholder="A tiny yellow robot switches off the moon"
              className="w-full bg-transparent py-3 font-serif text-xl text-white placeholder:text-neutral-600 focus:outline-none"
              autoComplete="off"
            />
            <span className={`tabular shrink-0 font-mono text-[11px] ${briefLen > BRIEF_MAX - 10 ? "text-gold-soft" : "text-neutral-500"}`}>
              {briefLen}/{BRIEF_MAX}
            </span>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            {PRESETS.map((p) => (
              <button key={p} type="button" onClick={() => setBrief(p)} className="rounded-full border border-white/10 px-3 py-1 text-xs text-neutral-300 transition hover:border-gold/50 hover:text-gold-soft">
                {p}
              </button>
            ))}
          </div>

          <fieldset className="mt-5">
            <legend className="font-mono text-[11px] uppercase tracking-[0.25em] text-neutral-500">Who pays</legend>
            <div className="mt-2 grid gap-2 sm:grid-cols-2">
              {[
                { own: false, title: "Sponsored", sub: `480P · 1 vs ${SWARM_SIZE} · ${formatUsd(videoCostUsd("480P") * (1 + SWARM_SIZE))}` },
                { own: true, title: "Your GMI key", sub: `${resolution} · 1 vs ${SWARM_SIZE} · ${formatUsd(videoCostUsd(resolution) * (1 + SWARM_SIZE))}` },
              ].map((o) => (
                <button
                  key={o.title}
                  type="button"
                  aria-pressed={ownKey === o.own}
                  onClick={() => setOwnKey(o.own)}
                  className={`rounded-xl border px-4 py-3 text-left transition ${ownKey === o.own ? "border-gold/60 bg-gold/[0.08]" : "border-white/10 hover:border-white/25"}`}
                >
                  <span className="block text-sm font-semibold text-white">{o.title}</span>
                  <span className="block font-mono text-[11px] text-neutral-400">{o.sub}</span>
                </button>
              ))}
            </div>
          </fieldset>

          {ownKey ? (
            <div className="mt-4 grid gap-3 sm:grid-cols-[1fr_auto]">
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
                  className="w-full rounded-lg border border-white/10 bg-black/40 px-3 py-2.5 font-mono text-sm text-white placeholder:text-neutral-600 focus:border-gold/50 focus:outline-none"
                />
                <p className="mt-1.5 text-[11px] text-neutral-500">Sent with each request to GMI Cloud and kept only in this tab’s memory. Never stored or logged.</p>
              </div>
              <select
                aria-label="Resolution"
                value={resolution}
                onChange={(e) => setResolution(e.target.value === "480P" ? "480P" : "720P")}
                className="h-[42px] rounded-lg border border-white/10 bg-black/40 px-3 font-mono text-sm text-white"
              >
                <option value="720P">720P · $0.10/s</option>
                <option value="480P">480P · $0.05/s</option>
              </select>
            </div>
          ) : null}

          <div className="mt-5 rounded-xl border border-white/[0.06] bg-black/30 p-3 font-mono text-[11px] text-neutral-400">
            <div className="flex justify-between">
              <span className="text-cyan">Solo · 1 take</span>
              <span>{formatUsd(clipPrice)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gold-soft">
                Mini-swarm · {SWARM_SIZE} directors × {formatUsd(clipPrice)}
              </span>
              <span>{formatUsd(clipPrice * SWARM_SIZE)}</span>
            </div>
            <div className="mt-1 flex justify-between border-t border-white/[0.06] pt-1 text-neutral-200">
              <span>Video total · {ownKey ? resolution : "480P"} × 5s</span>
              <span>{formatUsd(plannedTotal)}</span>
            </div>
          </div>

          {sponsoredBlocked ? <p className="mt-3 text-xs text-gold-soft">{health?.sponsoredUnavailableReason} Switch to your own GMI key to run it.</p> : null}
          {error ? (
            <p role="alert" className="mt-3 text-sm text-fooled">
              {error}
            </p>
          ) : null}

          <button
            type="submit"
            disabled={!canStart || busy}
            className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gold px-5 py-3.5 text-base font-bold text-black transition hover:bg-gold-soft disabled:cursor-not-allowed disabled:bg-white/10 disabled:text-neutral-500"
          >
            {submitting ? "Casting directors…" : busy ? "Duel rendering…" : `Run the duel · ${formatUsd(plannedTotal)}`}
            {!submitting && !busy ? <Icon name="arrow-right" /> : null}
          </button>
        </form>

        <div className="rounded-2xl border border-white/[0.08] bg-panel/60 p-5">
          <div className="mb-4 flex items-center justify-between">
            <p className="font-mono text-[11px] uppercase tracking-[0.25em] text-neutral-500">Pipeline</p>
            {duel ? (
              <span className="tabular font-mono text-[11px] text-neutral-400">
                {Math.floor(elapsed / 60)}:{String(elapsed % 60).padStart(2, "0")} elapsed
              </span>
            ) : null}
          </div>
          {duel ? (
            <p className="mb-4 font-serif text-lg italic text-white">“{duel.brief}”</p>
          ) : (
            <p className="mb-4 text-sm text-neutral-500">Start a duel to watch each GMI Cloud stage report in.</p>
          )}
          <ol>
            <StageRow
              n={1}
              title="DeepSeek-V4.1-Flash writing director scripts"
              state={submitting ? "active" : duel ? "done" : "waiting"}
              detail={duel ? (duel.scriptSource === "deepseek" ? duel.directorMeta.map((d) => d.name).join(" · ") : "Model reply was unusable; built-in director templates stepped in.") : undefined}
            />
            <StageRow
              n={2}
              title="wan3.0-video rendering Solo + Swarm takes"
              state={!duel ? "waiting" : ready ? "done" : failed || timedOut ? "failed" : "active"}
              detail={duel ? `${duel.resolution} · 5s each · usually 1–4 minutes` : undefined}
            >
              {duel ? (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  <JobChip label="solo" item={solo} />
                  {duel.directorMeta.map((d, i) => (
                    <JobChip key={d.name + i} label={`dir ${i + 1}`} item={swarm[i] ?? (d.requestId ? undefined : { requestId: "", status: "failed", rawStatus: "rejected", videoUrl: null, thumbnailUrl: null, audioUrl: null })} />
                  ))}
                </div>
              ) : null}
            </StageRow>
            <StageRow n={3} title="Inworld TTS-2 Flash narration" state={narrationState} detail={duel ? `Voice: Alaric · ${duel.narrationText.length} chars` : undefined} />
            <StageRow n={4} title="Blind A/B ready" state={ready ? "done" : failed || timedOut ? "failed" : "waiting"} />
          </ol>
          {pollNote ? <p className="mt-4 text-xs text-gold-soft">{pollNote}</p> : null}
          {failed || timedOut ? (
            <p className="mt-4 text-xs text-fooled">
              {timedOut ? "Rendering took longer than 15 minutes, so this page stopped checking." : "A render failed on GMI Cloud, so this duel cannot be judged."}
            </p>
          ) : null}
          {duel && (ready || failed || timedOut) ? (
            <button type="button" onClick={reset} className="mt-4 text-xs text-neutral-400 underline underline-offset-4 hover:text-white">
              Clear and start another
            </button>
          ) : null}
        </div>
      </div>

      {ready && duel && reels ? (
        <div className="animate-rise mt-10">
          <div className="mb-4 flex flex-wrap items-baseline justify-between gap-3">
            <p className="text-sm text-steel">
              Which cut got <span className="font-semibold text-gold-soft">{swarmCount} directors ({formatUsd(duel.costSwarm)})</span> vs{" "}
              <span className="font-semibold text-cyan">1 director ({formatUsd(duel.costSolo)})</span>?
            </p>
            {vote ? (
              <p className={`font-mono text-sm font-bold tracking-wider ${vote === swarmSide ? "text-gold-soft" : "text-fooled"}`}>
                {vote === swarmSide ? "NAILED IT — you spotted the swarm" : "FOOLED — the solo take won you over"}
              </p>
            ) : null}
          </div>
          <ScreeningDeck
            player={player}
            reels={reels}
            reveal={reveal}
            picked={vote}
            onVote={(s) => setVote((v) => v ?? s)}
            voteAmount={formatUsd(duel.costSwarm)}
            narrator={narrationUrl ? narrator : null}
            resetKey={duel.duelId}
            hideKeyHints
          />
          {narrationUrl ? <audio key={narrationUrl} ref={narrator.setAudio} src={narrationUrl} preload="none" /> : null}

          {vote ? (
            <div className="mt-8 grid gap-4 md:grid-cols-2">
              <article className="rounded-2xl border border-cyan/20 bg-cyan/[0.03] p-5">
                <p className="font-mono text-[11px] tracking-[0.2em] text-cyan">{formatUsd(duel.costSolo)} SOLO · RAW BRIEF</p>
                <p className="mt-3 font-mono text-[13px] leading-relaxed text-neutral-300">{duel.soloPrompt}</p>
                {duel.soloRequestId ? <CopyChip value={duel.soloRequestId} className="mt-3" /> : null}
              </article>
              {duel.directorMeta.map((d, i) => (
                <article key={d.name + i} className={`rounded-2xl border p-5 ${i === leadIndex ? "border-gold/40 bg-gold/[0.05]" : "border-white/[0.08] bg-white/[0.02]"}`}>
                  <p className="font-mono text-[11px] tracking-[0.2em] text-gold-soft">
                    DIRECTOR {i + 1}
                    {i === leadIndex ? " · SCREENED CUT" : ""}
                  </p>
                  <h3 className="mt-1 text-lg font-semibold text-white">
                    {d.name} <span className="font-normal text-neutral-500">· {d.lensStyle}</span>
                  </h3>
                  <p className="mt-3 font-mono text-[13px] leading-relaxed text-neutral-300">{d.prompt}</p>
                  {i !== leadIndex && swarm[i]?.videoUrl ? (
                    <video src={swarm[i]!.videoUrl!} controls loop playsInline muted className="mt-3 aspect-video w-full rounded-lg bg-black" />
                  ) : null}
                  {d.requestId ? <CopyChip value={d.requestId} className="mt-3" /> : null}
                </article>
              ))}
              <article className="rounded-2xl border border-white/[0.08] bg-panel/60 p-5">
                <p className="font-mono text-[11px] tracking-[0.2em] text-neutral-500">NARRATION · INWORLD TTS-2 FLASH</p>
                <p className="mt-3 font-serif text-lg italic text-neutral-200">“{duel.narrationText}”</p>
                <div className="mt-3 flex items-center gap-3">
                  <button
                    type="button"
                    onClick={narrator.toggle}
                    disabled={!narrationUrl || narrator.failed}
                    className="inline-flex items-center gap-2 rounded-lg border border-gold/40 px-3 py-1.5 text-xs text-gold-soft disabled:border-white/10 disabled:text-neutral-500"
                  >
                    <Icon name={narrator.playing ? "pause" : "play"} />
                    {narrationUrl && !narrator.failed ? (narrator.playing ? "Pause" : "Play") : "Not ready"}
                  </button>
                  <Waveform active={narrator.playing} className="text-gold-soft" />
                </div>
                <p className="mt-4 font-mono text-[11px] text-neutral-500">
                  Total charged · {formatUsd(duel.costTotal)} ({duel.mode === "sponsored" ? "sponsored" : "your key"})
                </p>
              </article>
            </div>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}

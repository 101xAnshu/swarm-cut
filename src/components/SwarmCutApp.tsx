"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type { ChallengesCatalog, Side } from "@/types/swarm";
import type { VoteStats } from "@/types/live";
import { formatUsd } from "@/lib/pricing";
import { readJson, writeJson } from "@/lib/client/storage";
import { useDualPlayer } from "@/hooks/useDualPlayer";
import { useNarrator } from "@/hooks/useNarrator";
import { Header } from "@/components/Header";
import { HowItWorksModal } from "@/components/HowItWorks";
import { LiveChallenger } from "@/components/LiveChallenger";
import { EditorialBand, ProductionNotes, PromptComparison, SwarmFilmstrip } from "@/components/RevealDetails";
import { ScreeningDeck, type Reel, type RevealInfo } from "@/components/ScreeningDeck";
import { TakeInspector } from "@/components/TakeInspector";
import { VerdictBanner } from "@/components/VerdictBanner";
import { Modal } from "@/components/ui/Modal";
import { MediaSlate } from "@/components/ui/MediaSlate";
import { BottomTicks, Mark } from "@/components/ui/Studio";
import Image from "next/image";

type VoteRecord = { picked: Side; correct: boolean };

const SIDES_KEY = "swarmcut:sides:v1";
const VOTES_KEY = "swarmcut:votes:v1";

const other = (s: Side): Side => (s === "A" ? "B" : "A");

export function SwarmCutApp({ catalog }: { catalog: ChallengesCatalog }) {
  const challenges = catalog.challenges;
  const [activeId, setActiveId] = useState(challenges[0]?.id ?? "");
  const [sides, setSides] = useState<Record<string, Side> | null>(null);
  const [votes, setVotes] = useState<Record<string, VoteRecord>>({});
  const [stats, setStats] = useState<Record<string, VoteStats>>({});
  const [persistence, setPersistence] = useState<"redis" | "memory" | null>(null);
  const [howOpen, setHowOpen] = useState(false);
  const [inspectIndex, setInspectIndex] = useState<number | null>(null);
  const [posterOpen, setPosterOpen] = useState(false);
  const [shareUrl, setShareUrl] = useState("");

  const challenge = challenges.find((c) => c.id === activeId) ?? challenges[0];
  const player = useDualPlayer();
  const narrator = useNarrator(challenge?.narrationUrl || null);

  useEffect(() => {
    const stored = readJson<Record<string, Side>>("session", SIDES_KEY, {});
    const assigned: Record<string, Side> = {};
    for (const c of challenges) {
      const s = stored[c.id];
      assigned[c.id] = s === "A" || s === "B" ? s : Math.random() < 0.5 ? "A" : "B";
    }
    writeJson("session", SIDES_KEY, assigned);
    setSides(assigned);
    setVotes(readJson<Record<string, VoteRecord>>("session", VOTES_KEY, {}));
    const fromUrl = new URLSearchParams(window.location.search).get("c");
    const match = challenges.find((c) => c.id === fromUrl || c.slug === fromUrl);
    if (match) setActiveId(match.id);
    setShareUrl(`${window.location.origin}${window.location.pathname}`);

    fetch("/api/votes", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { persistence: "redis" | "memory"; stats: VoteStats[] } | null) => {
        if (!data) return;
        setPersistence(data.persistence);
        setStats(Object.fromEntries(data.stats.map((s) => [s.challengeId, s])));
      })
      .catch(() => undefined);
  }, [challenges]);

  const score = useMemo(() => {
    const records = challenges.map((c) => votes[c.id]).filter((v): v is VoteRecord => Boolean(v));
    return { correct: records.filter((v) => v.correct).length, voted: records.length, total: challenges.length };
  }, [challenges, votes]);

  const select = useCallback(
    (id: string) => {
      const target = challenges.find((c) => c.id === id);
      if (!target) return;
      setActiveId(target.id);
      setInspectIndex(null);
      const url = new URL(window.location.href);
      url.searchParams.set("c", target.slug);
      url.hash = "";
      window.history.replaceState(null, "", url);
      window.scrollTo({ top: 0, behavior: "smooth" });
    },
    [challenges],
  );

  const nextId = useMemo(() => {
    if (!challenge) return null;
    const start = challenges.findIndex((c) => c.id === challenge.id);
    for (let i = 1; i <= challenges.length; i++) {
      const c = challenges[(start + i) % challenges.length]!;
      if (!votes[c.id]) return c.id;
    }
    return challenges[(start + 1) % challenges.length]?.id ?? null;
  }, [challenge, challenges, votes]);

  const vote = useCallback(
    (side: Side) => {
      if (!challenge || !sides || votes[challenge.id]) return;
      const correct = sides[challenge.id] === side;
      const next = { ...votes, [challenge.id]: { picked: side, correct } };
      setVotes(next);
      writeJson("session", VOTES_KEY, next);
      fetch("/api/votes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ challengeId: challenge.id, spottedSwarm: correct }),
      })
        .then((r) => (r.ok ? r.json() : null))
        .then((data: (VoteStats & { persistence: "redis" | "memory" }) | null) => {
          if (!data) return;
          setPersistence(data.persistence);
          setStats((s) => ({ ...s, [data.challengeId]: data }));
        })
        .catch(() => undefined);
    },
    [challenge, sides, votes],
  );

  const modalOpen = howOpen || posterOpen || inspectIndex !== null;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (modalOpen || e.metaKey || e.ctrlKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      if (target?.closest("input, textarea, select, [contenteditable='true']")) return;
      const key = e.key;
      if (key === "a" || key === "A" || key === "ArrowLeft") {
        e.preventDefault();
        vote("A");
      } else if (key === "b" || key === "B" || key === "ArrowRight") {
        e.preventDefault();
        vote("B");
      } else if (key === " ") {
        if (target?.closest("button, a")) return;
        e.preventDefault();
        player.toggle();
      } else if ((key === "n" || key === "N") && nextId) {
        e.preventDefault();
        select(nextId);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [modalOpen, vote, player, nextId, select]);

  if (!challenge) {
    return (
      <main className="grid min-h-dvh place-items-center p-6 text-center font-mono text-[13px] text-ink-2">
        <p>No screenings are loaded yet. Add challenges to src/data/challenges.json.</p>
      </main>
    );
  }

  const index = challenges.findIndex((c) => c.id === challenge.id);
  const solo = challenge.soloTake;
  const winner = challenge.swarmTakes.find((t) => t.id === challenge.swarmWinnerId) ?? challenge.swarmTakes[0] ?? solo;
  const swarmSide = sides?.[challenge.id] ?? challenge.defaultSwarmSide;
  const record = votes[challenge.id];
  const winnerIndex = challenge.swarmTakes.findIndex((t) => t.id === winner.id);
  const takeCount = challenge.swarmTakes.length;
  const swarmUsd = formatUsd(challenge.swarmCostUsd);
  const soloUsd = formatUsd(challenge.soloCostUsd);

  const reels = {
    [swarmSide]: { src: winner.videoUrl, poster: winner.thumbnailUrl },
    [other(swarmSide)]: { src: solo.videoUrl, poster: solo.thumbnailUrl },
  } as Record<Side, Reel>;

  const reveal = record
    ? ({
        [swarmSide]: {
          tone: "swarm",
          tag: `${swarmUsd} swarm`,
          badge: `${swarmUsd} · ${takeCount} directors · best of ${takeCount}`,
          byline: `${winner.directorName} · ${winner.lensStyle}`,
          score: winner.criticScore,
          requestId: winner.gmiRequestId,
          onInspect: () => setInspectIndex(winnerIndex >= 0 ? winnerIndex : 0),
        },
        [other(swarmSide)]: {
          tone: "solo",
          tag: `${soloUsd} solo`,
          badge: `${soloUsd} · 1 director · 1 take`,
          byline: `${solo.directorName} · ${solo.lensStyle}`,
          score: solo.criticScore,
          requestId: solo.gmiRequestId,
        },
      } as Record<Side, RevealInfo>)
    : null;

  const nextTitle = nextId && nextId !== challenge.id ? challenges.find((c) => c.id === nextId)?.title : undefined;

  return (
    <>
      <Header
        challenges={challenges}
        activeId={challenge.id}
        results={Object.fromEntries(challenges.map((c) => [c.id, votes[c.id]?.correct]))}
        score={{ correct: score.correct, total: score.total }}
        onSelect={select}
        onHowItWorks={() => setHowOpen(true)}
      />

      <main id="top" className="mx-auto max-w-[1280px] border-x border-rule">
        <section aria-label="Screening room">
          <div className="relative border-b border-rule">
            <div aria-hidden="true" className="blueprint pointer-events-none absolute inset-0" />
            <div className="relative px-5 pb-7 pt-8 sm:px-10 sm:pb-8 sm:pt-10">
              <h1 key={challenge.id} className="animate-rise max-w-[1080px] text-balance text-[30px] font-medium leading-[1.05] tracking-[-0.04em] text-ink sm:text-[48px]">
                {challenge.brief}
              </h1>
              <div className="mt-4 flex flex-wrap items-baseline justify-between gap-x-8 gap-y-2">
                <p className="max-w-[920px] font-mono text-[12.5px] leading-[1.65] text-ink-2 sm:text-[13px]">
                  Same brief. Same model ({challenge.model}). One cut cost {soloUsd}, the other cost {swarmUsd} across {takeCount} directors.
                </p>
                <p className="tabular hidden font-mono text-[12px] text-ink-3 sm:block">
                  Screening {String(index + 1).padStart(2, "0")} of {String(challenges.length).padStart(2, "0")}
                </p>
              </div>
            </div>
            <BottomTicks />
          </div>

          {record ? (
            <VerdictBanner
              correct={record.correct}
              score={score}
              stats={stats[challenge.id]}
              persistence={persistence}
              onNext={() => nextId && select(nextId)}
              nextLabel={nextTitle ? "Next screening" : "Replay screenings"}
              nextTitle={nextTitle}
              swarmAmount={swarmUsd}
              soloAmount={soloUsd}
            />
          ) : null}

          {sides ? (
            <ScreeningDeck
              player={player}
              reels={reels}
              reveal={reveal}
              picked={record?.picked ?? null}
              onVote={vote}
              voteAmount={swarmUsd}
              narrator={narrator}
              resetKey={challenge.id}
            />
          ) : (
            <div aria-busy="true">
              <div className="grid gap-px border-b border-rule bg-rule md:grid-cols-2">
                {(["A", "B"] as const).map((s) => (
                  <div key={s} className="bg-canvas p-4 sm:p-5">
                    <div className="relative aspect-video overflow-hidden border border-black/[0.12]">
                      <MediaSlate title={`Threading Cut ${s}`} />
                    </div>
                    <div className="mt-3 h-[52px] rounded-lg border border-black/10 bg-white/60" />
                  </div>
                ))}
              </div>
              <div className="h-12 border-b border-rule" />
            </div>
          )}
          <audio key={challenge.narrationUrl} ref={narrator.setAudio} src={challenge.narrationUrl || undefined} preload="none" />
        </section>

        {record ? (
          <>
            <PromptComparison solo={solo} winner={winner} soloCost={challenge.soloCostUsd} swarmCost={challenge.swarmCostUsd} />
            <SwarmFilmstrip challenge={challenge} onInspect={setInspectIndex} />
            <EditorialBand challenge={challenge} narrator={narrator} onZoom={() => setPosterOpen(true)} score={score} url={shareUrl} />
            <ProductionNotes challenge={challenge} />
          </>
        ) : null}

        <LiveChallenger />

        <footer className="relative px-5 pb-8 pt-14 sm:px-10 sm:pt-20">
          <div aria-hidden="true" className="flex select-none items-center justify-between text-watermark">
            <Mark className="h-auto w-[21%] shrink-0" color="currentColor" />
            <svg viewBox="0 0 760 132" className="h-auto w-[75%]">
              <text x="0" y="118" fontSize="160" fontWeight="600" textLength="760" lengthAdjust="spacingAndGlyphs" fill="currentColor">
                Swarm Cut
              </text>
            </svg>
          </div>
          <div className="mt-10 flex flex-wrap items-center justify-between gap-x-8 gap-y-2 border-t border-rule pt-5 font-mono text-[12px] leading-[1.6] text-ink-3">
            <p>
              Built on GMI Cloud · wan3.0-video · DeepSeek-V4.1-Flash · Gemini 3.1 Image · Inworld TTS-2 Flash ·{" "}
              <a href="https://github.com/101xAnshu/swarm-cut" target="_blank" rel="noopener noreferrer" className="text-ink-2 underline decoration-black/20 underline-offset-[3px] hover:text-ink">
                Open source on GitHub
              </a>
            </p>
          </div>
        </footer>
      </main>

      <HowItWorksModal open={howOpen} onClose={() => setHowOpen(false)} />
      <TakeInspector
        takes={challenge.swarmTakes}
        index={inspectIndex}
        winnerId={challenge.swarmWinnerId}
        model={challenge.model}
        onClose={() => setInspectIndex(null)}
        onNavigate={setInspectIndex}
      />
      <Modal open={posterOpen} onClose={() => setPosterOpen(false)} label={`${challenge.title} poster`}>
        <div className="p-3 sm:p-5">
          <div className="relative aspect-[3/4] max-h-[82vh] w-full overflow-hidden border border-black/[0.12] bg-[#E9E9E9]">
            <Image src={challenge.posterUrl} alt={`${challenge.title} theatrical poster`} fill sizes="(min-width: 768px) 768px, 100vw" className="object-contain" />
          </div>
          <p className="mt-3 font-mono text-[12px] text-ink-3">
            {challenge.title} · gemini-3.1-flash-image-preview
          </p>
        </div>
      </Modal>
    </>
  );
}

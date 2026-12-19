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
import { PosterNarratorCard, ProductionNotes, PromptComparison, ShareCard, SwarmFilmstrip } from "@/components/RevealDetails";
import { ScreeningDeck, type Reel, type RevealInfo } from "@/components/ScreeningDeck";
import { TakeInspector } from "@/components/TakeInspector";
import { VerdictBanner } from "@/components/VerdictBanner";
import { Modal } from "@/components/ui/Modal";
import { MediaSlate } from "@/components/ui/MediaSlate";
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
      <main className="grid min-h-dvh place-items-center p-6 text-center text-neutral-400">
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

  const reels = {
    [swarmSide]: { src: winner.videoUrl, poster: winner.thumbnailUrl },
    [other(swarmSide)]: { src: solo.videoUrl, poster: solo.thumbnailUrl },
  } as Record<Side, Reel>;

  const reveal = record
    ? ({
        [swarmSide]: {
          tone: "gold",
          badge: `${formatUsd(challenge.swarmCostUsd)} · ${challenge.swarmTakes.length} DIRECTORS · BEST OF ${challenge.swarmTakes.length}`,
          byline: `${winner.directorName} · ${winner.lensStyle}`,
          score: winner.criticScore,
          requestId: winner.gmiRequestId,
          onInspect: () => setInspectIndex(winnerIndex >= 0 ? winnerIndex : 0),
        },
        [other(swarmSide)]: {
          tone: "cyan",
          badge: `${formatUsd(challenge.soloCostUsd)} · 1 DIRECTOR · 1 TAKE`,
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

      <main id="top" className="mx-auto max-w-7xl px-4 pb-20 sm:px-6">
        <section aria-label="Screening room" className="pt-5 sm:pt-7">
          <div className="flex flex-col gap-1.5">
            <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
              <span className="font-mono text-[11px] tracking-[0.3em] text-gold-soft">BRIEF {String(index + 1).padStart(2, "0")}</span>
              <h1 className="font-serif text-[1.65rem] leading-tight text-white sm:text-4xl">
                <span className="italic">“{challenge.brief}”</span>
              </h1>
            </div>
            {record ? null : (
              <p className="text-sm text-steel">
                Which side got <span className="font-semibold text-gold-soft">10 directors ({formatUsd(challenge.swarmCostUsd)})</span> vs{" "}
                <span className="font-semibold text-cyan">1 director ({formatUsd(challenge.soloCostUsd)})</span>? Same model:{" "}
                <code className="rounded bg-white/[0.05] px-1.5 py-0.5 font-mono text-xs text-neutral-200">{challenge.model}</code>
              </p>
            )}
          </div>

          {record ? (
            <VerdictBanner
              correct={record.correct}
              score={score}
              stats={stats[challenge.id]}
              persistence={persistence}
              onNext={() => nextId && select(nextId)}
              nextLabel={nextTitle ? `Next: ${nextTitle}` : "Replay screenings"}
            />
          ) : null}

          <div className="mt-5">
            {sides ? (
              <ScreeningDeck
                player={player}
                reels={reels}
                reveal={reveal}
                picked={record?.picked ?? null}
                onVote={vote}
                voteAmount={formatUsd(challenge.swarmCostUsd)}
                narrator={narrator}
                resetKey={challenge.id}
              />
            ) : (
              <div className="grid gap-4 md:grid-cols-2 md:gap-5" aria-busy="true">
                {(["A", "B"] as const).map((s) => (
                  <div key={s} className="relative aspect-video overflow-hidden rounded-xl ring-1 ring-white/10">
                    <MediaSlate title={`Threading Cut ${s}`} />
                  </div>
                ))}
              </div>
            )}
            <audio key={challenge.narrationUrl} ref={narrator.setAudio} src={challenge.narrationUrl || undefined} preload="none" />
          </div>
        </section>

        {record ? (
          <div className="mt-14 space-y-14">
            <PromptComparison solo={solo} winner={winner} soloCost={challenge.soloCostUsd} swarmCost={challenge.swarmCostUsd} />
            <SwarmFilmstrip challenge={challenge} onInspect={setInspectIndex} />
            <div className="grid gap-5 lg:grid-cols-[1.4fr_1fr]">
              <PosterNarratorCard challenge={challenge} narrator={narrator} onZoom={() => setPosterOpen(true)} />
              <ShareCard correct={score.correct} voted={score.voted} total={score.total} url={shareUrl} highlight={score.voted === score.total} />
            </div>
            <ProductionNotes challenge={challenge} />
          </div>
        ) : null}

        <LiveChallenger />
      </main>

      <footer className="border-t border-white/[0.06] py-8">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 font-mono text-[11px] text-neutral-500 sm:px-6">
          <span>SWARM CUT · every frame rendered on GMI Cloud</span>
          <span>{catalog.pricingNote}</span>
          <a href="https://gmicloud.ai" target="_blank" rel="noopener noreferrer" className="hover:text-neutral-200">
            gmicloud.ai
          </a>
        </div>
      </footer>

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
        <div className="relative aspect-[3/4] max-h-[85vh] w-full overflow-hidden rounded-2xl bg-black">
          <Image src={challenge.posterUrl} alt={`${challenge.title} theatrical poster`} fill sizes="(min-width: 768px) 768px, 100vw" className="object-contain" />
        </div>
      </Modal>
    </>
  );
}

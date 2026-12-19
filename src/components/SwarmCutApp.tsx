"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { ChallengesCatalog, Side } from "@/types/swarm";
import type { VoteStats } from "@/types/live";
import { formatUsd } from "@/lib/pricing";
import { readJson, writeJson } from "@/lib/client/storage";
import { useDualPlayer } from "@/hooks/useDualPlayer";
import { useNarrator } from "@/hooks/useNarrator";
import { BriefStrip } from "@/components/BriefStrip";
import { Header, type LiveStatus } from "@/components/Header";
import { HowItWorksModal } from "@/components/HowItWorks";
import { LiveChallenger } from "@/components/LiveChallenger";
import { PromptsModal } from "@/components/PromptsModal";
import { PlaybackControls, ScreeningStage, type Reel, type RevealInfo } from "@/components/ScreeningDeck";
import { ShareModal } from "@/components/ShareModal";
import { TakesModal } from "@/components/TakesModal";
import { Modal } from "@/components/ui/Modal";
import { TopTicks, frameClass } from "@/components/ui/Studio";

type VoteRecord = { picked: Side; correct: boolean };
type ModalName = "how" | "takes" | "prompts" | "share" | "live";

const SIDES_KEY = "swarmcut:sides:v1";
const VOTES_KEY = "swarmcut:votes:v1";
const SHARE_DELAY_MS = 1800;

const other = (s: Side): Side => (s === "A" ? "B" : "A");
const randomSide = (): Side => (Math.random() < 0.5 ? "A" : "B");

export function SwarmCutApp({ catalog }: { catalog: ChallengesCatalog }) {
  const challenges = catalog.challenges;
  const [activeId, setActiveId] = useState(challenges[0]?.id ?? "");
  const [sides, setSides] = useState<Record<string, Side> | null>(null);
  const [votes, setVotes] = useState<Record<string, VoteRecord>>({});
  const [stats, setStats] = useState<Record<string, VoteStats>>({});
  const [persistence, setPersistence] = useState<"redis" | "memory" | null>(null);
  const [modal, setModal] = useState<ModalName | null>(null);
  const [takeIndex, setTakeIndex] = useState<number | null>(null);
  const [liveStatus, setLiveStatus] = useState<LiveStatus>("idle");
  const [shareUrl, setShareUrl] = useState("");
  const shareTimer = useRef<number | null>(null);

  const challenge = challenges.find((c) => c.id === activeId) ?? challenges[0];
  const player = useDualPlayer();
  const narrator = useNarrator(challenge?.narrationUrl || null);

  useEffect(() => {
    const stored = readJson<Record<string, Side>>("session", SIDES_KEY, {});
    const assigned: Record<string, Side> = {};
    for (const c of challenges) {
      const s = stored[c.id];
      assigned[c.id] = s === "A" || s === "B" ? s : randomSide();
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

  useEffect(
    () => () => {
      if (shareTimer.current) window.clearTimeout(shareTimer.current);
    },
    [],
  );

  const score = useMemo(() => {
    const records = challenges.map((c) => votes[c.id]).filter((v): v is VoteRecord => Boolean(v));
    return { correct: records.filter((v) => v.correct).length, voted: records.length, total: challenges.length };
  }, [challenges, votes]);

  const results = useMemo(() => Object.fromEntries(challenges.map((c) => [c.id, votes[c.id]?.correct])), [challenges, votes]);

  const select = useCallback(
    (id: string) => {
      const target = challenges.find((c) => c.id === id);
      if (!target) return;
      setActiveId(target.id);
      setTakeIndex(null);
      setModal(null);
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
      if (challenges.every((c) => next[c.id])) {
        if (shareTimer.current) window.clearTimeout(shareTimer.current);
        shareTimer.current = window.setTimeout(() => setModal((m) => m ?? "share"), SHARE_DELAY_MS);
      }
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
    [challenge, challenges, sides, votes],
  );

  const closeModal = useCallback(() => setModal(null), []);
  const openModal = useCallback((name: ModalName) => {
    if (shareTimer.current) window.clearTimeout(shareTimer.current);
    setModal(name);
  }, []);
  const openTakes = useCallback(
    (index: number | null) => {
      setTakeIndex(index);
      openModal("takes");
    },
    [openModal],
  );

  const playAgain = useCallback(() => {
    const fresh = Object.fromEntries(challenges.map((c) => [c.id, randomSide()])) as Record<string, Side>;
    writeJson("session", SIDES_KEY, fresh);
    writeJson("session", VOTES_KEY, {});
    setSides(fresh);
    setVotes({});
    if (challenges[0]) select(challenges[0].id);
  }, [challenges, select]);

  const modalOpen = modal !== null;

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
  const allDone = score.voted === score.total;

  const reels = sides
    ? ({
        [swarmSide]: { src: winner.videoUrl, poster: winner.thumbnailUrl },
        [other(swarmSide)]: { src: solo.videoUrl, poster: solo.thumbnailUrl },
      } as Record<Side, Reel>)
    : null;

  const reveal = record
    ? ({
        [swarmSide]: {
          tone: "swarm",
          tag: `${swarmUsd} swarm`,
          badge: `${swarmUsd} swarm · ${takeCount} directors`,
          byline: `${winner.directorName} · ${winner.lensStyle}`,
          score: winner.criticScore,
          requestId: winner.gmiRequestId,
          onInspect: () => openTakes(winnerIndex >= 0 ? winnerIndex : 0),
        },
        [other(swarmSide)]: {
          tone: "solo",
          tag: `${soloUsd} solo`,
          badge: `${soloUsd} solo · 1 take`,
          byline: `${solo.directorName} · ${solo.lensStyle}`,
          score: solo.criticScore,
          requestId: solo.gmiRequestId,
        },
      } as Record<Side, RevealInfo>)
    : null;

  const nextTitle = nextId && nextId !== challenge.id ? challenges.find((c) => c.id === nextId)?.title : undefined;

  return (
    <>
      <div className="flex min-h-dvh flex-col lg:h-dvh lg:min-h-0 lg:overflow-hidden">
        <Header
          challenges={challenges}
          activeId={challenge.id}
          results={results}
          score={score}
          liveStatus={liveStatus}
          onSelect={select}
          onHowItWorks={() => openModal("how")}
          onShare={() => openModal("share")}
          onLive={() => openModal("live")}
        />

        <BriefStrip
          resetKey={challenge.id}
          brief={challenge.brief}
          model={challenge.model}
          soloUsd={soloUsd}
          swarmUsd={swarmUsd}
          round={index + 1}
          rounds={challenges.length}
          takeCount={takeCount}
          verdict={record ? { correct: record.correct, stats: stats[challenge.id], persistence } : null}
          onAllTakes={() => openTakes(null)}
          onPrompts={() => openModal("prompts")}
          onNext={() => (allDone ? openModal("share") : nextId && select(nextId))}
          nextLabel={allDone ? `Share ${score.correct}/${score.total}` : "Next"}
          nextTitle={allDone ? "Open your score card" : nextTitle}
        />

        <main aria-label="Screening room" className="flex min-h-0 flex-1 flex-col">
          <div className={`${frameClass} flex min-h-0 flex-1 flex-col`}>
            <ScreeningStage
              player={player}
              reels={reels}
              reveal={reveal}
              picked={record?.picked ?? null}
              onVote={vote}
              voteAmount={swarmUsd}
              resetKey={challenge.id}
              fit
              className="min-h-0 flex-1"
            />
          </div>
        </main>

        <div className="shrink-0 border-t border-rule">
          <div className={`${frameClass} flex flex-wrap items-center justify-between gap-x-6 gap-y-1 px-2 py-1.5 sm:px-4 lg:h-11 lg:flex-nowrap lg:py-0`}>
            <div className="flex flex-wrap items-center gap-0.5">
              <PlaybackControls player={player} narrator={narrator} />
            </div>
            <div className="flex items-center gap-5 px-2 font-mono text-[11.5px] text-ink-3">
              <span className="hidden items-center gap-4 lg:flex">
                <span>
                  <span className="text-ink">A</span> / <span className="text-ink">B</span> vote
                </span>
                <span>
                  <span className="text-ink">Space</span> play
                </span>
                <span>
                  <span className="text-ink">N</span> next
                </span>
              </span>
              <span aria-hidden="true" className="hidden h-3.5 w-px bg-rule lg:block" />
              <a href="https://gmicloud.ai" target="_blank" rel="noopener noreferrer" className="transition-colors hover:text-ink">
                GMI Cloud
              </a>
              <a href="https://github.com/101xAnshu/swarm-cut" target="_blank" rel="noopener noreferrer" className="transition-colors hover:text-ink">
                GitHub
              </a>
            </div>
            <TopTicks />
          </div>
        </div>
        <audio key={challenge.narrationUrl} ref={narrator.setAudio} src={challenge.narrationUrl || undefined} preload="none" />
      </div>

      <HowItWorksModal open={modal === "how"} onClose={closeModal} />
      <TakesModal open={modal === "takes"} challenge={challenge} index={takeIndex} onIndex={setTakeIndex} onClose={closeModal} />
      <PromptsModal key={challenge.id} open={modal === "prompts"} onClose={closeModal} challenge={challenge} winner={winner} narrator={narrator} />
      <ShareModal
        open={modal === "share"}
        onClose={closeModal}
        challenges={challenges}
        results={results}
        score={score}
        url={shareUrl}
        onSelect={select}
        onPlayAgain={playAgain}
        onLive={() => openModal("live")}
      />
      <Modal open={modal === "live"} onClose={closeModal} label="Run your own blind duel" size="4xl" tone="dark" keepMounted>
        <LiveChallenger active={modal === "live"} onStatus={setLiveStatus} />
      </Modal>
    </>
  );
}

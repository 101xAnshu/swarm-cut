"use client";

import { useEffect, useState } from "react";
import type { Challenge, DirectorTake } from "@/types/swarm";
import { criticScorePct, formatCriticScore, formatUsd } from "@/lib/pricing";
import { Icon } from "@/components/icons";
import { CopyChip } from "@/components/ui/CopyChip";
import { MediaSlate } from "@/components/ui/MediaSlate";
import { Modal } from "@/components/ui/Modal";
import { Dot, buttonClass } from "@/components/ui/Studio";
import { TakeThumb } from "@/components/ui/TakeThumb";

const pad = (n: number) => String(n).padStart(2, "0");

function InspectorVideo({ take }: { take: DirectorTake }) {
  const [failed, setFailed] = useState(!take.videoUrl);
  if (failed) return <MediaSlate title="Take not loaded yet" detail={take.videoUrl} />;
  return (
    <video
      src={take.videoUrl}
      poster={take.thumbnailUrl || undefined}
      controls
      autoPlay
      loop
      playsInline
      onError={() => setFailed(true)}
      className="absolute inset-0 size-full bg-ink object-contain"
    />
  );
}

function ContactSheet({ challenge, onPick }: { challenge: Challenge; onPick: (index: number) => void }) {
  const takes = challenge.swarmTakes;
  const spend = takes.reduce((sum, t) => sum + t.costUsd, 0);
  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2 border-b border-rule pb-4 pl-5 pr-14 pt-5 sm:pl-6">
        <div className="min-w-0">
          <h2 className="text-[22px] font-medium leading-[1.15] tracking-[-0.03em] text-ink">All {takes.length} takes</h2>
          <p className="mt-1 font-mono text-[12px] text-ink-3">Ten directors, one brief. The top critic score became the {formatUsd(challenge.swarmCostUsd)} cut.</p>
        </div>
        <p className="tabular font-mono text-[12px] text-ink-3">
          {takes.length} × {formatUsd(takes[0]?.costUsd ?? 0.5)} = <span className="text-ink">{formatUsd(spend)}</span>
        </p>
      </div>
      <ol className="grid grid-cols-2 gap-px bg-rule sm:grid-cols-5">
        {takes.map((take, i) => {
          const winner = take.id === challenge.swarmWinnerId;
          return (
            <li key={take.id} className="flex bg-canvas">
              <button type="button" onClick={() => onPick(i)} className="wash group flex w-full flex-col p-3 text-left" data-wash={winner ? "soft" : undefined}>
                <div className="relative aspect-video w-full overflow-hidden border border-black/[0.12] bg-ink">
                  <TakeThumb thumbnailUrl={take.thumbnailUrl} videoUrl={take.videoUrl} alt={`Take ${i + 1} by ${take.directorName}`} sizes="(min-width: 640px) 200px, 46vw" />
                  <span className="absolute inset-0 grid place-items-center bg-ink/25 opacity-0 transition-opacity duration-200 group-hover:opacity-100">
                    <span className="grid size-7 place-items-center rounded-full bg-white text-ink">
                      <Icon name="play" className="size-3" />
                    </span>
                  </span>
                </div>
                <div className="mt-2.5 flex items-start justify-between gap-2">
                  <p className="min-w-0 truncate text-[14px] font-medium leading-snug tracking-[-0.02em] text-ink">{take.directorName}</p>
                  <span className="tabular shrink-0 pt-[2px] font-mono text-[11px] text-ink-3">{pad(i + 1)}</span>
                </div>
                <p className="mt-0.5 truncate font-mono text-[11.5px] text-ink-3">{take.lensStyle}</p>
                <div className="mt-2 flex items-center justify-between gap-2 font-mono text-[11.5px]">
                  <span className="tabular text-ink">{formatCriticScore(take.criticScore)}</span>
                  {winner ? (
                    <span className="inline-flex items-center gap-1.5 text-vermilion">
                      <Dot />
                      Winner
                    </span>
                  ) : null}
                </div>
              </button>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

function Inspector({
  takes,
  index,
  winnerId,
  model,
  onNavigate,
  onBack,
}: {
  takes: DirectorTake[];
  index: number;
  winnerId: string;
  model: string;
  onNavigate: (index: number) => void;
  onBack: () => void;
}) {
  const take = takes[index]!;
  const winner = take.id === winnerId;
  const prev = () => onNavigate((index - 1 + takes.length) % takes.length);
  const next = () => onNavigate((index + 1) % takes.length);
  return (
    <div>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-rule py-3 pl-3 pr-16 sm:pl-4">
        <button type="button" onClick={onBack} className="inline-flex h-8 items-center gap-1.5 rounded-md px-2 text-[13px] text-ink-2 transition-colors hover:bg-black/[0.04] hover:text-ink">
          <Icon name="chevron-left" className="size-3.5" />
          Back to all {takes.length}
        </button>
        <span aria-hidden="true" className="h-4 w-px bg-rule" />
        <span className="tabular font-mono text-[12px] text-ink-3">
          Take {pad(index + 1)} of {pad(takes.length)}
        </span>
        {winner ? (
          <span className="inline-flex items-center gap-1.5 font-mono text-[12px] text-vermilion">
            <Dot />
            Winner
          </span>
        ) : null}
        <div className="ml-auto flex gap-1.5">
          <button type="button" onClick={prev} className={buttonClass.secondarySm} aria-label="Previous take">
            <Icon name="chevron-left" className="size-3.5" /> Prev
          </button>
          <button type="button" onClick={next} className={buttonClass.secondarySm} aria-label="Next take">
            Next <Icon name="chevron-right" className="size-3.5" />
          </button>
        </div>
      </div>
      <div className="grid lg:grid-cols-[1.65fr_1fr]">
        <div className="flex items-center border-b border-rule p-3 sm:p-4 lg:border-b-0 lg:border-r">
          <div className="relative aspect-video w-full overflow-hidden border border-black/[0.12] bg-ink">
            <InspectorVideo key={take.id} take={take} />
          </div>
        </div>
        <div className="flex flex-col lg:max-h-[min(74vh,640px)] lg:overflow-y-auto">
          <div className="border-b border-rule px-5 py-4">
            <h3 className="text-[22px] font-medium leading-[1.1] tracking-[-0.03em] text-ink">{take.directorName}</h3>
            <p className="mt-1 font-mono text-[12px] text-ink-3">{take.lensStyle}</p>
            <CopyChip value={take.gmiRequestId} className="mt-2" />
            <div className="mt-4 flex items-center gap-4">
              <span className="tabular text-[24px] font-medium leading-none tracking-[-0.04em] text-ink">{formatCriticScore(take.criticScore)}</span>
              <span className="relative h-px flex-1 bg-black/15">
                <span className={`absolute inset-y-[-0.5px] left-0 h-[2px] ${winner ? "bg-vermilion" : "bg-ink"}`} style={{ width: `${criticScorePct(take.criticScore)}%` }} />
              </span>
            </div>
            {take.criticNote ? <p className="mt-3 font-mono text-[12px] leading-[1.6] text-ink-2">{take.criticNote}</p> : null}
          </div>
          <div className="border-b border-rule px-5 py-4">
            <p className="text-[13px] font-medium text-ink">Exact prompt</p>
            <p className="mt-1.5 whitespace-pre-wrap font-mono text-[12px] leading-[1.6] text-ink-2">{take.prompt}</p>
          </div>
          <dl className="grid grid-cols-3 gap-px bg-rule">
            {[
              ["Cost", formatUsd(take.costUsd)],
              ["Format", `${take.resolution} · ${take.durationSec}s`],
              ["Model", model],
            ].map(([k, v]) => (
              <div key={k} className="min-w-0 bg-canvas px-5 py-2.5">
                <dt className="text-[12px] font-medium text-ink">{k}</dt>
                <dd className="truncate font-mono text-[12px] text-ink-3" title={v}>
                  {v}
                </dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
    </div>
  );
}

/** Contact sheet of every swarm take; picking one swaps in the Director's Cut inspector. */
export function TakesModal({
  open,
  challenge,
  index,
  onIndex,
  onClose,
}: {
  open: boolean;
  challenge: Challenge;
  index: number | null;
  onIndex: (index: number | null) => void;
  onClose: () => void;
}) {
  const takes = challenge.swarmTakes;
  const inspecting = index !== null && Boolean(takes[index]);

  useEffect(() => {
    if (!open || index === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") onIndex((index + 1) % takes.length);
      if (e.key === "ArrowLeft") onIndex((index - 1 + takes.length) % takes.length);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, index, takes.length, onIndex]);

  return (
    <Modal open={open} onClose={onClose} label={inspecting ? "Director's cut inspector" : "All swarm takes"} size="5xl">
      {inspecting ? (
        <Inspector takes={takes} index={index} winnerId={challenge.swarmWinnerId} model={challenge.model} onNavigate={onIndex} onBack={() => onIndex(null)} />
      ) : (
        <ContactSheet challenge={challenge} onPick={onIndex} />
      )}
    </Modal>
  );
}

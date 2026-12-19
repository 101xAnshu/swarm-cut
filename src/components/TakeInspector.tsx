"use client";

import { useEffect, useState } from "react";
import type { DirectorTake } from "@/types/swarm";
import { criticScorePct, formatCriticScore, formatUsd } from "@/lib/pricing";
import { Icon } from "@/components/icons";
import { CopyChip } from "@/components/ui/CopyChip";
import { MediaSlate } from "@/components/ui/MediaSlate";
import { Modal } from "@/components/ui/Modal";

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
      className="absolute inset-0 size-full bg-black object-contain"
    />
  );
}

export function TakeInspector({
  takes,
  index,
  winnerId,
  model,
  onClose,
  onNavigate,
}: {
  takes: DirectorTake[];
  index: number | null;
  winnerId: string;
  model: string;
  onClose: () => void;
  onNavigate: (index: number) => void;
}) {
  const open = index !== null && Boolean(takes[index]);
  const take = index !== null ? takes[index] : undefined;

  useEffect(() => {
    if (index === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") onNavigate((index + 1) % takes.length);
      if (e.key === "ArrowLeft") onNavigate((index - 1 + takes.length) % takes.length);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [index, takes.length, onNavigate]);

  return (
    <Modal open={open} onClose={onClose} label="Director's cut inspector" wide>
      {take && index !== null ? (
        <div className="grid lg:grid-cols-[1.7fr_1fr]">
          <div className="flex items-center overflow-hidden rounded-t-2xl bg-black lg:rounded-l-2xl lg:rounded-tr-none">
            <div className="relative aspect-video w-full">
              <InspectorVideo key={take.id} take={take} />
            </div>
          </div>
          <div className="flex max-h-[80vh] flex-col gap-4 overflow-y-auto p-5 sm:p-6">
            <div className="flex items-center gap-2 pr-10">
              <span className="font-mono text-[11px] tracking-[0.25em] text-neutral-500">
                TAKE {String(index + 1).padStart(2, "0")} / {String(takes.length).padStart(2, "0")}
              </span>
              {take.id === winnerId ? <span className="rounded bg-gold px-1.5 py-0.5 font-mono text-[10px] font-bold text-black">WINNER</span> : null}
            </div>
            <div>
              <h3 className="font-serif text-3xl text-white">{take.directorName}</h3>
              <p className="mt-1 inline-block rounded-full border border-white/10 px-2.5 py-0.5 font-mono text-[11px] uppercase tracking-wider text-neutral-400">{take.lensStyle}</p>
            </div>
            <div>
              <div className="flex items-center gap-3">
                <span className="tabular font-mono text-2xl text-gold-soft">{formatCriticScore(take.criticScore)}</span>
                <span className="relative h-1.5 flex-1 overflow-hidden rounded-full bg-white/10">
                  <span className="absolute inset-y-0 left-0 rounded-full bg-gold" style={{ width: `${criticScorePct(take.criticScore)}%` }} />
                </span>
              </div>
              {take.criticNote ? <p className="mt-2 text-sm leading-relaxed text-neutral-300">{take.criticNote}</p> : null}
            </div>
            <div>
              <p className="font-mono text-[11px] uppercase tracking-[0.25em] text-neutral-500">Exact prompt</p>
              <p className="mt-2 whitespace-pre-wrap rounded-lg border border-white/[0.07] bg-black/30 p-3 font-mono text-[12px] leading-relaxed text-neutral-300">{take.prompt}</p>
            </div>
            <dl className="grid grid-cols-3 gap-3 font-mono text-[11px]">
              <div>
                <dt className="text-neutral-500">COST</dt>
                <dd className="text-neutral-100">{formatUsd(take.costUsd)}</dd>
              </div>
              <div>
                <dt className="text-neutral-500">FORMAT</dt>
                <dd className="text-neutral-100">
                  {take.resolution} · {take.durationSec}s
                </dd>
              </div>
              <div>
                <dt className="text-neutral-500">MODEL</dt>
                <dd className="truncate text-neutral-100">{model}</dd>
              </div>
            </dl>
            <CopyChip value={take.gmiRequestId} className="self-start" />
            <div className="mt-auto flex gap-2 pt-2">
              <button type="button" onClick={() => onNavigate((index - 1 + takes.length) % takes.length)} className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg border border-white/10 py-2 text-sm text-neutral-300 hover:border-white/30">
                <Icon name="chevron-left" /> Prev
              </button>
              <button type="button" onClick={() => onNavigate((index + 1) % takes.length)} className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg border border-white/10 py-2 text-sm text-neutral-300 hover:border-white/30">
                Next <Icon name="chevron-right" />
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </Modal>
  );
}

"use client";

import { useEffect, useState } from "react";
import type { DirectorTake } from "@/types/swarm";
import { criticScorePct, formatCriticScore, formatUsd } from "@/lib/pricing";
import { Icon } from "@/components/icons";
import { CopyChip } from "@/components/ui/CopyChip";
import { MediaSlate } from "@/components/ui/MediaSlate";
import { Modal } from "@/components/ui/Modal";
import { Dot, buttonClass } from "@/components/ui/Studio";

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

  const winner = take?.id === winnerId;

  return (
    <Modal open={open} onClose={onClose} label="Director's cut inspector" wide>
      {take && index !== null ? (
        <div className="grid lg:grid-cols-[1.7fr_1fr]">
          <div className="flex items-center border-b border-rule p-3 sm:p-5 lg:border-b-0 lg:border-r">
            <div className="relative aspect-video w-full overflow-hidden border border-black/[0.12] bg-ink">
              <InspectorVideo key={take.id} take={take} />
            </div>
          </div>
          <div className="flex max-h-[82vh] flex-col overflow-y-auto">
            <div className="flex items-center gap-3 border-b border-rule px-5 py-4 pr-14 font-mono text-[12px] text-ink-3 sm:px-6">
              <span className="tabular">
                Take {String(index + 1).padStart(2, "0")} of {String(takes.length).padStart(2, "0")}
              </span>
              {winner ? (
                <span className="inline-flex items-center gap-1.5 text-vermilion">
                  <Dot />
                  Winner
                </span>
              ) : null}
            </div>
            <div className="border-b border-rule px-5 py-5 sm:px-6">
              <h3 className="text-[26px] font-medium leading-[1.1] tracking-[-0.03em] text-ink">{take.directorName}</h3>
              <p className="mt-1.5 font-mono text-[12.5px] text-ink-3">{take.lensStyle}</p>
              <div className="mt-5 flex items-center gap-4">
                <span className="tabular text-[28px] font-medium leading-none tracking-[-0.04em] text-ink">{formatCriticScore(take.criticScore)}</span>
                <span className="relative h-px flex-1 bg-black/15">
                  <span className={`absolute inset-y-[-0.5px] left-0 h-[2px] ${winner ? "bg-vermilion" : "bg-ink"}`} style={{ width: `${criticScorePct(take.criticScore)}%` }} />
                </span>
              </div>
              {take.criticNote ? <p className="mt-4 font-mono text-[12.5px] leading-[1.65] text-ink-2">{take.criticNote}</p> : null}
            </div>
            <div className="border-b border-rule px-5 py-5 sm:px-6">
              <p className="text-[13px] font-medium text-ink">Exact prompt</p>
              <p className="mt-2 whitespace-pre-wrap font-mono text-[12.5px] leading-[1.65] text-ink-2">{take.prompt}</p>
            </div>
            <dl className="grid grid-cols-3 gap-px border-b border-rule bg-rule">
              {[
                ["Cost", formatUsd(take.costUsd)],
                ["Format", `${take.resolution} · ${take.durationSec}s`],
                ["Model", model],
              ].map(([k, v]) => (
                <div key={k} className="min-w-0 bg-surface px-5 py-3 sm:px-6">
                  <dt className="text-[12px] font-medium text-ink">{k}</dt>
                  <dd className="truncate font-mono text-[12px] text-ink-3" title={v}>
                    {v}
                  </dd>
                </div>
              ))}
            </dl>
            <div className="px-5 py-4 sm:px-6">
              <CopyChip value={take.gmiRequestId} />
            </div>
            <div className="mt-auto flex gap-2 border-t border-rule px-5 py-4 sm:px-6">
              <button type="button" onClick={() => onNavigate((index - 1 + takes.length) % takes.length)} className={`${buttonClass.secondary} flex-1`}>
                <Icon name="chevron-left" className="size-3.5" /> Prev
              </button>
              <button type="button" onClick={() => onNavigate((index + 1) % takes.length)} className={`${buttonClass.secondary} flex-1`}>
                Next <Icon name="chevron-right" className="size-3.5" />
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </Modal>
  );
}

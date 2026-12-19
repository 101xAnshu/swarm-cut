"use client";

import { IMAGE_PRICE_PER_IMAGE, TTS_PRICE_PER_MILLION_CHARS, VIDEO_PRICE_PER_SEC, formatUsd } from "@/lib/pricing";
import { Icon } from "@/components/icons";
import { Modal } from "@/components/ui/Modal";
import { buttonClass } from "@/components/ui/Studio";

const FLOW = [
  ["DeepSeek-V4.1-Flash", "10 director personas write 10 shot prompts from one brief"],
  ["wan3.0-video", `1 solo take from the raw brief + 10 swarm takes, $${VIDEO_PRICE_PER_SEC["720P"].toFixed(2)}/s at 720P`],
  ["Critic pass", "Every take is scored; the top score becomes the swarm cut"],
  ["Gemini 3.1 + Inworld TTS", `Poster (~${formatUsd(IMAGE_PRICE_PER_IMAGE)}) and narration ($${TTS_PRICE_PER_MILLION_CHARS}/1M chars)`],
  ["Blind A/B", "Cuts are shuffled per visitor; you pick which one cost $5.00"],
  ["Live Challenger", "Your own brief as a 1-vs-2 mini duel: sponsored at 480P, or 720P with your GMI key"],
];

export function HowItWorksModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Modal open={open} onClose={onClose} label="How Swarm Cut works">
      <div className="border-b border-rule px-6 pb-5 pr-14 pt-6">
        <h2 className="text-[26px] font-medium leading-[1.1] tracking-[-0.035em] text-ink">How Swarm Cut works</h2>
        <p className="mt-2 max-w-2xl font-mono text-[12px] leading-[1.6] text-ink-2">
          Two cuts of the same one-line brief, rendered by the same video model at the same length and resolution. One is a single director’s single take.
          The other is the best of ten directors. Same model, ten times the creative search budget. Can you tell?
        </p>
      </div>
      <div className="grid gap-px border-b border-rule bg-rule sm:grid-cols-2">
        <div className="bg-canvas px-6 py-4">
          <p className="text-[13px] font-medium text-ink">Solo</p>
          <p className="tabular mt-1 text-[20px] font-medium tracking-[-0.03em] text-ink">$0.10/s × 5s = $0.50</p>
          <p className="mt-0.5 font-mono text-[11.5px] text-ink-3">1 director · 1 take · raw brief as the prompt</p>
        </div>
        <div className="wash bg-canvas px-6 py-4" data-wash="on">
          <p className="text-[13px] font-medium text-ink">Swarm</p>
          <p className="tabular mt-1 text-[20px] font-medium tracking-[-0.03em] text-ink">10 × $0.50 = $5.00</p>
          <p className="mt-0.5 font-mono text-[11.5px] text-ink-3">10 directors · 10 takes · best of 10</p>
        </div>
      </div>
      <ol className="grid gap-px border-b border-rule bg-rule sm:grid-cols-3">
        {FLOW.map(([title, body], i) => (
          <li key={title} className="bg-canvas px-5 py-4">
            <span className="tabular font-mono text-[11px] text-ink-3">{String(i + 1).padStart(2, "0")}</span>
            <p className="mt-1.5 text-[13.5px] font-medium tracking-[-0.015em] text-ink">{title}</p>
            <p className="mt-1 font-mono text-[11.5px] leading-[1.55] text-ink-2">{body}</p>
          </li>
        ))}
      </ol>
      <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-4">
        <p className="max-w-md font-mono text-[11.5px] leading-[1.6] text-ink-3">Every asset is generated on GMI Cloud. Your own GMI key is forwarded per request and never stored or logged.</p>
        <a href="https://gmicloud.ai" target="_blank" rel="noopener noreferrer" className={buttonClass.primarySm}>
          GMI Cloud
          <Icon name="external" className="size-3.5" />
        </a>
      </div>
    </Modal>
  );
}

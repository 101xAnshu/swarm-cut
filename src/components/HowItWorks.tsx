"use client";

import { IMAGE_PRICE_PER_IMAGE, MODELS, TTS_PRICE_PER_MILLION_CHARS, VIDEO_PRICE_PER_SEC, formatUsd } from "@/lib/pricing";
import { Icon } from "@/components/icons";
import { Modal } from "@/components/ui/Modal";
import { Dot, buttonClass } from "@/components/ui/Studio";

const STACK = [
  { model: MODELS.llm, role: "Writes each director’s shot prompt and the narration script", price: "Per token (GMI list price)" },
  { model: MODELS.video, role: "Renders every 5-second take, solo and swarm", price: `$${VIDEO_PRICE_PER_SEC["720P"].toFixed(2)}/s at 720P · $${VIDEO_PRICE_PER_SEC["480P"].toFixed(2)}/s at 480P` },
  { model: MODELS.image, role: "Paints the theatrical poster", price: `~${formatUsd(IMAGE_PRICE_PER_IMAGE)} per image (GMI token rate)` },
  { model: MODELS.tts, role: "Voices the trailer narration", price: `$${TTS_PRICE_PER_MILLION_CHARS} per 1M characters` },
];

const FLOW = [
  ["Brief", "One line of text"],
  ["DeepSeek-V4.1-Flash", "10 director personas write 10 shot prompts"],
  ["wan3.0-video", "1 solo take from the raw brief + 10 swarm takes"],
  ["Critic pass", "Every take is scored; the top score becomes the Swarm cut"],
  ["Gemini 3.1 + Inworld", "Poster and narrator for the screening"],
  ["Blind A/B", "You pick which cut cost $5.00"],
];

function SubHeading({ children }: { children: React.ReactNode }) {
  return <h3 className="text-[17px] font-medium tracking-[-0.025em] text-ink">{children}</h3>;
}

export function HowItWorksModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Modal open={open} onClose={onClose} label="How Swarm Cut works">
      <div className="max-h-[88vh] overflow-y-auto">
        <div className="border-b border-rule px-6 pb-7 pt-8 sm:px-8">
          <h2 className="pr-10 text-[30px] font-medium leading-[1.05] tracking-[-0.04em] text-ink sm:text-[36px]">How Swarm Cut works</h2>
          <p className="mt-4 max-w-2xl font-mono text-[12.5px] leading-[1.65] text-ink-2">
            Each screening pairs two cuts of the same one-line brief, rendered by the same video model at the same resolution and length. One cut came from a
            single director with a single take. The other is the best of ten takes from ten directors with ten different visual approaches. Cut A and Cut B are
            shuffled for every session, so nothing on the page gives the answer away.
          </p>
        </div>

        <div className="grid gap-px border-b border-rule bg-rule sm:grid-cols-2">
          <div className="bg-surface px-6 py-6 sm:px-8">
            <SubHeading>Solo</SubHeading>
            <p className="tabular mt-3 text-[22px] font-medium tracking-[-0.03em] text-ink">$0.10/s × 5s = $0.50</p>
            <p className="mt-1 font-mono text-[12px] text-ink-3">1 director · 1 take · raw brief as the prompt</p>
          </div>
          <div className="wash bg-surface px-6 py-6 sm:px-8" data-wash="on">
            <SubHeading>Swarm</SubHeading>
            <p className="tabular mt-3 text-[22px] font-medium tracking-[-0.03em] text-ink">10 × $0.50 = $5.00</p>
            <p className="mt-1 font-mono text-[12px] text-ink-3">10 directors · 10 takes · best of 10</p>
          </div>
        </div>

        <div className="border-b border-rule px-6 py-7 sm:px-8">
          <SubHeading>GMI Cloud stack</SubHeading>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[520px] text-left">
              <thead className="text-[12px] text-ink-3">
                <tr className="border-b border-rule">
                  <th className="py-2 pr-4 font-medium">Model</th>
                  <th className="py-2 pr-4 font-medium">Job</th>
                  <th className="py-2 font-medium">Price</th>
                </tr>
              </thead>
              <tbody>
                {STACK.map((s) => (
                  <tr key={s.model} className="border-b border-rule align-top last:border-b-0">
                    <td className="whitespace-nowrap py-3 pr-4 font-mono text-[12px] text-ink">{s.model}</td>
                    <td className="py-3 pr-4 text-[13px] text-ink-2">{s.role}</td>
                    <td className="py-3 font-mono text-[12px] text-ink-3">{s.price}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="border-b border-rule px-6 pt-7 sm:px-8">
          <SubHeading>Pipeline</SubHeading>
        </div>
        <ol className="grid gap-px border-b border-rule bg-rule sm:grid-cols-3">
          {FLOW.map(([title, body], i) => (
            <li key={title} className="bg-surface px-6 py-5 sm:px-6">
              <span className="tabular font-mono text-[11.5px] text-ink-3">{String(i + 1).padStart(2, "0")}</span>
              <p className="mt-2 text-[14px] font-medium tracking-[-0.015em] text-ink">{title}</p>
              <p className="mt-1 font-mono text-[12px] leading-[1.55] text-ink-2">{body}</p>
            </li>
          ))}
        </ol>

        <div className="px-6 py-7 sm:px-8">
          <SubHeading>Live Challenger</SubHeading>
          <ul className="mt-3 space-y-2 font-mono text-[12.5px] leading-[1.6] text-ink-2">
            {[
              "Type your own brief and the same pipeline runs live on GMI Cloud.",
              "Sponsored runs render a 1-vs-2 mini duel at 480P: $0.25 for the solo take plus $0.50 for two swarm directors, $0.75 per run, behind a hard run cap and a per-visitor cooldown.",
              "Bring your own GMI key to render at 720P. Keys are forwarded to GMI Cloud for that request only and are never stored or logged.",
            ].map((line) => (
              <li key={line} className="flex gap-2.5">
                <Dot className="mt-[0.62em]" />
                <span>{line}</span>
              </li>
            ))}
          </ul>
          <a href="https://gmicloud.ai" target="_blank" rel="noopener noreferrer" className={`${buttonClass.primary} mt-6`}>
            GMI Cloud
            <Icon name="external" className="size-3.5" />
          </a>
        </div>
      </div>
    </Modal>
  );
}

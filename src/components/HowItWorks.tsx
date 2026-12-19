"use client";

import { IMAGE_PRICE_PER_IMAGE, MODELS, TTS_PRICE_PER_MILLION_CHARS, VIDEO_PRICE_PER_SEC, formatUsd } from "@/lib/pricing";
import { Icon } from "@/components/icons";
import { Modal } from "@/components/ui/Modal";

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

export function HowItWorksModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Modal open={open} onClose={onClose} label="How Swarm Cut works">
      <div className="max-h-[85vh] overflow-y-auto p-6 sm:p-8">
        <p className="font-mono text-[11px] uppercase tracking-[0.3em] text-gold-soft">How it works</p>
        <h2 className="mt-2 font-serif text-4xl text-white">Can money buy a better shot?</h2>
        <p className="mt-3 max-w-2xl text-sm leading-relaxed text-neutral-300">
          Each screening pairs two cuts of the same one-line brief, rendered by the same video model at the same resolution and length. One cut came from a
          single director with a single take. The other is the best of ten takes from ten directors with ten different visual approaches. Cut A and Cut B are
          shuffled for every session, so nothing on the page gives the answer away.
        </p>

        <div className="mt-6 grid gap-3 sm:grid-cols-2">
          <div className="rounded-xl border border-cyan/25 bg-cyan/[0.04] p-4">
            <p className="font-mono text-[11px] tracking-[0.2em] text-cyan">SOLO</p>
            <p className="tabular mt-1 font-mono text-2xl text-white">$0.10/s × 5s = $0.50</p>
            <p className="mt-1 text-xs text-neutral-400">1 director · 1 take · raw brief as the prompt</p>
          </div>
          <div className="rounded-xl border border-gold/30 bg-gold/[0.05] p-4">
            <p className="font-mono text-[11px] tracking-[0.2em] text-gold-soft">SWARM</p>
            <p className="tabular mt-1 font-mono text-2xl text-white">10 × $0.50 = $5.00</p>
            <p className="mt-1 text-xs text-neutral-400">10 directors · 10 takes · best of 10</p>
          </div>
        </div>

        <h3 className="mt-8 font-mono text-[11px] uppercase tracking-[0.3em] text-neutral-500">GMI Cloud stack</h3>
        <div className="mt-3 overflow-x-auto rounded-xl border border-white/[0.08]">
          <table className="w-full text-left text-sm">
            <thead className="bg-white/[0.03] font-mono text-[11px] uppercase tracking-wider text-neutral-500">
              <tr>
                <th className="px-4 py-2 font-normal">Model</th>
                <th className="px-4 py-2 font-normal">Job</th>
                <th className="px-4 py-2 font-normal">Price</th>
              </tr>
            </thead>
            <tbody>
              {STACK.map((s) => (
                <tr key={s.model} className="border-t border-white/[0.06] align-top">
                  <td className="whitespace-nowrap px-4 py-2.5 font-mono text-xs text-white">{s.model}</td>
                  <td className="px-4 py-2.5 text-neutral-300">{s.role}</td>
                  <td className="px-4 py-2.5 font-mono text-xs text-neutral-400">{s.price}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <h3 className="mt-8 font-mono text-[11px] uppercase tracking-[0.3em] text-neutral-500">Pipeline</h3>
        <ol className="mt-3 grid gap-2 sm:grid-cols-3">
          {FLOW.map(([title, body], i) => (
            <li key={title} className="relative rounded-xl border border-white/[0.08] bg-white/[0.02] p-3">
              <span className="font-mono text-[10px] text-neutral-500">{String(i + 1).padStart(2, "0")}</span>
              <p className="text-sm font-semibold text-white">{title}</p>
              <p className="mt-0.5 text-xs text-neutral-400">{body}</p>
            </li>
          ))}
        </ol>

        <h3 className="mt-8 font-mono text-[11px] uppercase tracking-[0.3em] text-neutral-500">Live Challenger</h3>
        <p className="mt-2 text-sm leading-relaxed text-neutral-300">
          Type your own brief and the same pipeline runs live on GMI Cloud. Sponsored runs render a 1-vs-2 mini duel at 480P: $0.25 for the solo take plus
          $0.50 for two swarm directors, $0.75 per run, behind a hard run cap and a per-visitor cooldown. Bring your own GMI key to render at 720P. Keys are
          forwarded to GMI Cloud for that request only and are never stored or logged.
        </p>

        <a
          href="https://gmicloud.ai"
          target="_blank"
          rel="noopener noreferrer"
          className="mt-6 inline-flex items-center gap-2 rounded-lg bg-white px-4 py-2 text-sm font-semibold text-black transition hover:bg-gold-soft"
        >
          GMI Cloud
          <Icon name="external" />
        </a>
      </div>
    </Modal>
  );
}

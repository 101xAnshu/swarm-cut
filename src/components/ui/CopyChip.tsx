"use client";

import { useState } from "react";
import { Icon } from "@/components/icons";

export async function copyText(value: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(value);
    return true;
  } catch {
    return false;
  }
}

export function CopyChip({ value, label = "GMI request", className = "" }: { value: string; label?: string; className?: string }) {
  const [copied, setCopied] = useState(false);
  const short = value.length > 18 ? `${value.slice(0, 8)}…${value.slice(-4)}` : value;
  return (
    <button
      type="button"
      title={`Copy ${label} id: ${value}`}
      onClick={async () => {
        if (await copyText(value)) {
          setCopied(true);
          window.setTimeout(() => setCopied(false), 1400);
        }
      }}
      className={`group inline-flex items-center gap-1.5 rounded-md border border-white/10 bg-white/[0.03] px-2 py-1 font-mono text-[11px] text-neutral-400 transition hover:border-white/25 hover:text-neutral-100 ${className}`}
    >
      <span className="text-neutral-500">{label}</span>
      <span className="tabular text-neutral-300">{short}</span>
      <Icon name={copied ? "check" : "copy"} className={`size-3.5 ${copied ? "text-emerald-400" : ""}`} />
    </button>
  );
}

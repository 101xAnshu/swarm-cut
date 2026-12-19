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
      className={`group inline-flex items-center gap-1.5 font-mono text-[12px] text-ink-3 transition-colors hover:text-ink ${className}`}
    >
      <span>{label}</span>
      <span className="tabular text-ink-2 underline decoration-black/20 underline-offset-[3px] group-hover:text-ink group-hover:decoration-ink">{copied ? "copied" : short}</span>
      <Icon name={copied ? "check" : "copy"} className={`size-3 ${copied ? "text-vermilion" : ""}`} />
    </button>
  );
}

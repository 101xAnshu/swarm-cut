"use client";

import { useEffect, useRef } from "react";
import { Icon } from "@/components/icons";

const SIZES = {
  md: "max-w-md",
  "3xl": "max-w-3xl",
  "4xl": "max-w-4xl",
  "5xl": "max-w-5xl",
} as const;

export function Modal({
  open,
  onClose,
  label,
  children,
  size = "3xl",
  tone = "light",
  keepMounted = false,
}: {
  open: boolean;
  onClose: () => void;
  label: string;
  children: React.ReactNode;
  size?: keyof typeof SIZES;
  tone?: "light" | "dark";
  /** Keep the content mounted (and its state alive) while the modal is closed. */
  keepMounted?: boolean;
}) {
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const previous = document.activeElement as HTMLElement | null;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
      previous?.focus?.();
    };
  }, [open, onClose]);

  if (!open && !keepMounted) return null;
  const dark = tone === "dark";
  // The tree shape stays identical open or closed so keepMounted content never remounts.
  return (
    <div
      hidden={!open}
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-[#141414]/40 p-3 backdrop-blur-[6px] sm:p-8"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={label}
        className={`animate-rise relative my-auto w-full ${SIZES[size]} border ${
          dark ? "border-white/10 bg-ink text-white" : "border-black/10 bg-canvas text-ink"
        } shadow-[0_30px_80px_-30px_rgba(20,20,20,0.5)]`}
      >
        <button
          ref={closeRef}
          type="button"
          onClick={onClose}
          className={`absolute right-3 top-3 z-20 grid size-8 place-items-center rounded-md border transition-colors ${
            dark ? "border-white/15 bg-white/[0.04] text-white hover:border-white/35" : "border-black/10 bg-white text-ink shadow-[0_1px_2px_rgba(0,0,0,0.05)] hover:border-black/25"
          }`}
          aria-label="Close"
        >
          <Icon name="close" className="size-3.5" />
        </button>
        {children}
      </div>
    </div>
  );
}

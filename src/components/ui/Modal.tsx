"use client";

import { useEffect, useRef } from "react";
import { Icon } from "@/components/icons";

export function Modal({
  open,
  onClose,
  label,
  children,
  wide = false,
}: {
  open: boolean;
  onClose: () => void;
  label: string;
  children: React.ReactNode;
  wide?: boolean;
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

  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-[#141414]/35 p-3 backdrop-blur-[6px] sm:items-center sm:p-8"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={label}
        className={`animate-rise relative w-full ${wide ? "max-w-6xl" : "max-w-3xl"} border border-black/10 bg-surface text-ink shadow-[0_30px_80px_-30px_rgba(20,20,20,0.45)]`}
      >
        <button
          ref={closeRef}
          type="button"
          onClick={onClose}
          className="absolute right-3 top-3 z-10 grid size-8 place-items-center rounded-lg border border-black/10 bg-white text-ink shadow-[0_1px_2px_rgba(0,0,0,0.05)] transition-colors hover:border-black/25"
          aria-label="Close"
        >
          <Icon name="close" className="size-3.5" />
        </button>
        {children}
      </div>
    </div>
  );
}

import { useId } from "react";

/** Two overlapping circles: a striped aperture on the left, a solid disc on the right. */
export function Mark({ className = "h-4 w-auto", color = "#EB4A24", title }: { className?: string; color?: string; title?: string }) {
  const id = useId().replace(/:/g, "");
  const rows = [-6, -1.4, 3.2, 7.8, 12.4, 17, 21.6, 26.2, 30.8];
  return (
    <svg viewBox="0 0 44 24" className={className} role={title ? "img" : undefined} aria-label={title} aria-hidden={title ? undefined : true}>
      <defs>
        <mask id={`m${id}`} maskUnits="userSpaceOnUse" x="0" y="0" width="44" height="24">
          <circle cx="12" cy="12" r="11.5" fill="#fff" />
          <circle cx="29.5" cy="12" r="13.4" fill="#000" />
        </mask>
      </defs>
      <g mask={`url(#m${id})`}>
        <g transform="rotate(-30 12 12)" stroke={color} strokeWidth="2.5" fill="none">
          {rows.map((y) => (
            <path key={y} d={`M-14 ${y} H38`} />
          ))}
        </g>
      </g>
      <circle cx="29.5" cy="12" r="11.5" fill={color} />
    </svg>
  );
}

/** 5px vermilion bullet. */
export function Dot({ className = "", tone = "accent" }: { className?: string; tone?: "accent" | "ink" | "muted" | "white" }) {
  const color = tone === "accent" ? "bg-vermilion" : tone === "ink" ? "bg-ink" : tone === "white" ? "bg-white" : "bg-ink/25";
  return <span aria-hidden="true" className={`inline-block size-[5px] shrink-0 rounded-full ${color} ${className}`} />;
}

/** 9px crosshair centred on a corner where a rail meets a hairline rule. */
export function Cross({ className = "" }: { className?: string }) {
  return (
    <span aria-hidden="true" className={`pointer-events-none absolute z-10 hidden size-[9px] sm:block ${className}`}>
      <span className="absolute left-1/2 top-0 h-full w-px -translate-x-1/2 bg-tick" />
      <span className="absolute left-0 top-1/2 h-px w-full -translate-y-1/2 bg-tick" />
    </span>
  );
}

/** Crosshairs on the bottom corners of a band. The band must be `relative` and not clip overflow. */
export function BottomTicks() {
  return (
    <>
      <Cross className="-bottom-[5px] -left-[5px]" />
      <Cross className="-bottom-[5px] -right-[5px]" />
    </>
  );
}

export function TopTicks() {
  return (
    <>
      <Cross className="-top-[5px] -left-[5px]" />
      <Cross className="-top-[5px] -right-[5px]" />
    </>
  );
}

/** Sentence-case section heading band. */
export function BandHeading({ id, title, children, ticks = true }: { id?: string; title: string; children?: React.ReactNode; ticks?: boolean }) {
  return (
    <div className="relative flex flex-wrap items-end justify-between gap-x-6 gap-y-3 border-b border-rule px-5 pb-6 pt-14 sm:px-10 sm:pt-20">
      <h2 id={id} className="text-[26px] font-medium leading-[1.1] tracking-[-0.03em] text-ink sm:text-[32px]">
        {title}
      </h2>
      {children}
      {ticks ? <BottomTicks /> : null}
    </div>
  );
}

const BUTTON_BASE =
  "inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-lg px-4 py-2 text-[13px] font-medium leading-5 tracking-[-0.01em] transition-colors duration-150 disabled:cursor-not-allowed";

export const buttonClass = {
  primary: `${BUTTON_BASE} bg-ink text-white shadow-[0_1px_2px_rgba(0,0,0,0.12)] hover:bg-[#2a2a2a] disabled:bg-ink/30`,
  secondary: `${BUTTON_BASE} border border-black/10 bg-white text-ink shadow-[0_1px_2px_rgba(0,0,0,0.05)] hover:border-black/20 disabled:text-ink-3`,
  inverse: `${BUTTON_BASE} bg-white text-ink shadow-[0_1px_2px_rgba(0,0,0,0.3)] hover:bg-[#e9e9e9] disabled:bg-white/15 disabled:text-white/40 disabled:shadow-none`,
  ghostDark: `${BUTTON_BASE} border border-white/15 text-white hover:border-white/35 disabled:text-white/40`,
} as const;

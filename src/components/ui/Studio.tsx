/*
 * The Swarm Cut mark: one dark frame spliced against three vermilion slices along a
 * single diagonal blade line. One take on the left, the swarm of takes on the right.
 */
export const MARK_SOLO_PATH = "M0 0H12L8 24H0Z";
export const MARK_SWARM_PATHS = ["M14.5 0H24V6.8H13.37Z", "M13.07 8.6H24V15.4H11.93Z", "M11.63 17.2H24V24H10.5Z"] as const;

export function markSvg(ink = "#141414", accent = "#EB4A24"): string {
  const slices = MARK_SWARM_PATHS.map((d) => `<path d="${d}" fill="${accent}"/>`).join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="${MARK_SOLO_PATH}" fill="${ink}"/>${slices}</svg>`;
}

export function StudioMark({
  className = "size-4",
  ink = "#141414",
  accent = "#EB4A24",
  title,
}: {
  className?: string;
  ink?: string;
  accent?: string;
  title?: string;
}) {
  return (
    <svg viewBox="0 0 24 24" className={className} role={title ? "img" : undefined} aria-label={title} aria-hidden={title ? undefined : true}>
      <path d={MARK_SOLO_PATH} fill={ink} />
      {MARK_SWARM_PATHS.map((d) => (
        <path key={d} d={d} fill={accent} />
      ))}
    </svg>
  );
}

/** Centered studio frame: the vertical hairline rails every band shares. */
export const frameClass = "relative mx-auto w-full max-w-[1360px] border-x border-rule";

/** 5px vermilion bullet. */
export function Dot({ className = "", tone = "accent" }: { className?: string; tone?: "accent" | "ink" | "muted" | "white" }) {
  const color = tone === "accent" ? "bg-vermilion" : tone === "ink" ? "bg-ink" : tone === "white" ? "bg-white/40" : "bg-ink/25";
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

const BUTTON_BASE =
  "inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-lg px-4 py-2 text-[13px] font-medium leading-5 tracking-[-0.01em] transition-colors duration-150 disabled:cursor-not-allowed";
const BUTTON_SM =
  "inline-flex h-8 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-md px-3 text-[13px] font-medium tracking-[-0.01em] transition-colors duration-150 disabled:cursor-not-allowed";

export const buttonClass = {
  primary: `${BUTTON_BASE} bg-ink text-white shadow-[0_1px_2px_rgba(0,0,0,0.12)] hover:bg-[#2a2a2a] disabled:bg-ink/30`,
  secondary: `${BUTTON_BASE} border border-black/10 bg-white text-ink shadow-[0_1px_2px_rgba(0,0,0,0.05)] hover:border-black/20 disabled:text-ink-3`,
  inverse: `${BUTTON_BASE} bg-white text-ink shadow-[0_1px_2px_rgba(0,0,0,0.3)] hover:bg-[#e9e9e9] disabled:bg-white/15 disabled:text-white/40 disabled:shadow-none`,
  ghostDark: `${BUTTON_BASE} border border-white/15 text-white hover:border-white/35 disabled:text-white/40`,
  primarySm: `${BUTTON_SM} bg-ink text-white shadow-[0_1px_2px_rgba(0,0,0,0.12)] hover:bg-[#2a2a2a] disabled:bg-ink/30`,
  secondarySm: `${BUTTON_SM} border border-black/10 bg-white text-ink shadow-[0_1px_2px_rgba(0,0,0,0.05)] hover:border-black/25 disabled:text-ink-3`,
  ghostDarkSm: `${BUTTON_SM} border border-white/15 text-white hover:border-white/35 disabled:text-white/40`,
} as const;

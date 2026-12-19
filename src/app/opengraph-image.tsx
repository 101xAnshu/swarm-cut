import { ImageResponse } from "next/og";

export const alt = "Swarm Cut: can you spot the $5 shot?";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const CANVAS = "#F2F2F2";
const INK = "#141414";
const INK_2 = "#5C5C5C";
const INK_3 = "#7A7A7A";
const RULE = "rgba(17,17,17,0.09)";
const TICK = "#C6C6C6";
const VERMILION = "#EB4A24";

const HEADLINE = "Can you spot the $5 shot?";
const SUBTITLE = "Same brief. Same model. One cut is a single take, the other is the best of ten.";
const MONO_TEXT = `${SUBTITLE}Cut ACut B$0.50 or $5.00?wan3.0-video1 director10 directorsSwarm Cut0123456789·`;

const MARK_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 44 24"><defs><mask id="m" maskUnits="userSpaceOnUse" x="0" y="0" width="44" height="24"><circle cx="12" cy="12" r="11.5" fill="#fff"/><circle cx="29.5" cy="12" r="13.4" fill="#000"/></mask></defs><g mask="url(#m)"><g transform="rotate(-30 12 12)" stroke="${VERMILION}" stroke-width="2.5" fill="none">${[-6, -1.4, 3.2, 7.8, 12.4, 17, 21.6, 26.2, 30.8]
  .map((y) => `<path d="M-14 ${y} H38"/>`)
  .join("")}</g></g><circle cx="29.5" cy="12" r="11.5" fill="${VERMILION}"/></svg>`;
const MARK_SRC = `data:image/svg+xml;base64,${Buffer.from(MARK_SVG).toString("base64")}`;

/** Fetches a subset of a Google font as TTF. Returns null offline so the image still renders with the default face. */
async function googleFont(family: string, weight: number, text: string): Promise<ArrayBuffer | null> {
  try {
    const url = `https://fonts.googleapis.com/css2?family=${family.replace(/ /g, "+")}:wght@${weight}&text=${encodeURIComponent(text)}`;
    const css = await (await fetch(url)).text();
    const src = css.match(/src: url\((.+?)\) format\('(opentype|truetype)'\)/)?.[1];
    if (!src) return null;
    const res = await fetch(src);
    return res.ok ? await res.arrayBuffer() : null;
  } catch {
    return null;
  }
}

function Cross({ x, y }: { x: number; y: number }) {
  return (
    <div style={{ position: "absolute", left: x - 6, top: y - 6, width: 13, height: 13, display: "flex" }}>
      <div style={{ position: "absolute", left: 6, top: 0, width: 1, height: 13, background: TICK }} />
      <div style={{ position: "absolute", left: 0, top: 6, width: 13, height: 1, background: TICK }} />
    </div>
  );
}

function CutCell({ side, swarm }: { side: string; swarm: boolean }) {
  return (
    <div
      style={{
        flex: 1,
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        padding: "26px 32px",
        ...(swarm ? { backgroundImage: "linear-gradient(180deg, rgba(235,74,36,0.12) 0%, rgba(235,74,36,0.02) 70%, rgba(235,74,36,0) 100%)" } : {}),
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 10, fontFamily: "Mono", fontSize: 20, color: INK_3 }}>
        <div style={{ width: 7, height: 7, borderRadius: 7, background: swarm ? VERMILION : "rgba(20,20,20,0.25)" }} />
        {side}
      </div>
      <div style={{ display: "flex", fontFamily: "Inter", fontSize: 38, fontWeight: 500, letterSpacing: -1.2, color: INK }}>$0.50 or $5.00?</div>
    </div>
  );
}

export default async function OpengraphImage() {
  const [interMedium, mono] = await Promise.all([googleFont("Inter", 500, `${HEADLINE}${MONO_TEXT}`), googleFont("JetBrains Mono", 400, MONO_TEXT)]);
  const fonts = [
    ...(interMedium ? [{ name: "Inter", data: interMedium, weight: 500 as const, style: "normal" as const }] : []),
    ...(mono ? [{ name: "Mono", data: mono, weight: 400 as const, style: "normal" as const }] : []),
  ];

  const LEFT = 64;
  const RIGHT = 1136;
  const NAV_RULE = 84;
  const BAND_RULE = 446;
  const railX = [LEFT, RIGHT];
  const ruleY = [NAV_RULE, BAND_RULE];

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          position: "relative",
          backgroundColor: CANVAS,
          backgroundImage: `linear-gradient(to right, rgba(17,17,17,0.035) 1px, transparent 1px), linear-gradient(to bottom, rgba(17,17,17,0.035) 1px, transparent 1px)`,
          backgroundSize: "116px 116px",
          fontFamily: "Inter",
          color: INK,
        }}
      >
        <div style={{ position: "absolute", left: LEFT, top: 0, width: 1, height: 630, background: RULE }} />
        <div style={{ position: "absolute", left: RIGHT, top: 0, width: 1, height: 630, background: RULE }} />
        <div style={{ position: "absolute", left: 0, top: NAV_RULE, width: 1200, height: 1, background: RULE }} />
        <div style={{ position: "absolute", left: 0, top: BAND_RULE, width: 1200, height: 1, background: RULE }} />
        {railX.flatMap((x) => ruleY.map((y) => <Cross key={`${x}-${y}`} x={x} y={y} />))}

        <div style={{ position: "absolute", left: LEFT + 40, top: 0, height: NAV_RULE, display: "flex", alignItems: "center", gap: 14 }}>
          <img src={MARK_SRC} width={40} height={22} alt="" />
          <div style={{ display: "flex", fontSize: 26, fontWeight: 500, letterSpacing: -0.6 }}>Swarm Cut</div>
        </div>
        <div style={{ position: "absolute", right: 1200 - RIGHT + 40, top: 0, height: NAV_RULE, display: "flex", alignItems: "center", fontFamily: "Mono", fontSize: 18, color: INK_3 }}>
          wan3.0-video · 1 director vs 10 directors
        </div>

        <div style={{ position: "absolute", left: LEFT + 40, top: NAV_RULE + 46, width: 990, display: "flex", flexDirection: "column" }}>
          <div style={{ display: "flex", flexDirection: "column", fontSize: 96, fontWeight: 500, letterSpacing: -4, lineHeight: 1 }}>
            <span>Can you spot</span>
            <span>the $5 shot?</span>
          </div>
          <div style={{ display: "flex", marginTop: 26, fontFamily: "Mono", fontSize: 22, lineHeight: 1.55, color: INK_2, maxWidth: 860 }}>{SUBTITLE}</div>
        </div>

        <div style={{ position: "absolute", left: LEFT + 1, top: BAND_RULE + 1, width: RIGHT - LEFT - 1, height: 630 - BAND_RULE - 1, display: "flex" }}>
          <CutCell side="Cut A" swarm={false} />
          <div style={{ width: 1, height: "100%", background: RULE }} />
          <CutCell side="Cut B" swarm />
        </div>
      </div>
    ),
    { ...size, fonts: fonts.length ? fonts : undefined },
  );
}

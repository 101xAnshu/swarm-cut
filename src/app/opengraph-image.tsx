import { ImageResponse } from "next/og";

export const alt = "Swarm Cut: can you spot the $5 shot?";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: 64,
          backgroundColor: "#08090C",
          backgroundImage: "radial-gradient(circle at 50% 0%, rgba(245,166,35,0.22), rgba(8,9,12,0) 60%)",
          color: "#fff",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 14, fontSize: 28, letterSpacing: 10, fontWeight: 700 }}>
          <div style={{ width: 16, height: 16, borderRadius: 8, background: "#F5A623" }} />
          SWARM CUT
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
          <div style={{ fontSize: 78, fontWeight: 700, lineHeight: 1.05 }}>Can you spot the $5 shot?</div>
          <div style={{ fontSize: 30, color: "#94A3B8" }}>Same brief. Same model. One cut is a single take, the other is the best of ten.</div>
        </div>
        <div style={{ display: "flex", gap: 24 }}>
          <div style={{ display: "flex", flex: 1, flexDirection: "column", padding: 24, borderRadius: 20, border: "2px solid rgba(125,211,252,0.5)", background: "rgba(125,211,252,0.06)" }}>
            <div style={{ fontSize: 22, color: "#7DD3FC", letterSpacing: 4 }}>CUT A</div>
            <div style={{ fontSize: 44, fontWeight: 700 }}>$0.50 or $5.00?</div>
          </div>
          <div style={{ display: "flex", flex: 1, flexDirection: "column", padding: 24, borderRadius: 20, border: "2px solid rgba(245,166,35,0.6)", background: "rgba(245,166,35,0.08)" }}>
            <div style={{ fontSize: 22, color: "#FFB84D", letterSpacing: 4 }}>CUT B</div>
            <div style={{ fontSize: 44, fontWeight: 700 }}>$0.50 or $5.00?</div>
          </div>
        </div>
      </div>
    ),
    size,
  );
}

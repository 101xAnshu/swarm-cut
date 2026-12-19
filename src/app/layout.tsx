import type { Metadata, Viewport } from "next";
import { Instrument_Serif, JetBrains_Mono, Space_Grotesk } from "next/font/google";
import "./globals.css";

const grotesk = Space_Grotesk({ subsets: ["latin"], variable: "--font-grotesk", display: "swap" });
const jetbrains = JetBrains_Mono({ subsets: ["latin"], variable: "--font-jetbrains", display: "swap" });
const instrument = Instrument_Serif({ subsets: ["latin"], weight: "400", style: ["normal", "italic"], variable: "--font-instrument", display: "swap" });

function siteUrl(): URL {
  const explicit = process.env.NEXT_PUBLIC_SITE_URL;
  const vercel = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  if (explicit) return new URL(explicit);
  if (vercel) return new URL(`https://${vercel}`);
  return new URL("http://localhost:3000");
}

const title = "Swarm Cut: can you spot the $5 shot?";
const description =
  "One AI director gets one take for $0.50. Ten directors swarm the same brief for $5.00. Same model. Watch both cuts blind and pick the expensive one.";

export const metadata: Metadata = {
  metadataBase: siteUrl(),
  title,
  description,
  applicationName: "Swarm Cut",
  openGraph: { title, description, type: "website", siteName: "Swarm Cut" },
  twitter: { card: "summary_large_image", title, description },
};

export const viewport: Viewport = {
  themeColor: "#08090C",
  colorScheme: "dark",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${grotesk.variable} ${jetbrains.variable} ${instrument.variable}`}>
      <body className="screening-room grain min-h-dvh font-sans">{children}</body>
    </html>
  );
}

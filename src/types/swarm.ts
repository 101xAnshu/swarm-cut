export interface DirectorTake {
  id: string;
  directorName: string;
  lensStyle: string;
  prompt: string;
  videoUrl: string;
  thumbnailUrl: string;
  gmiRequestId: string;
  costUsd: number;
  durationSec: number;
  resolution: "720P";
  criticScore: number;
  criticNote: string;
  isWinner?: boolean;
}

export interface Challenge {
  id: string;
  slug: string;
  title: string;
  brief: string;
  tagline: string;
  posterUrl: string;
  narrationUrl: string;
  narrationText: string;
  narrationVoice: string;
  model: "wan3.0-video";
  soloCostUsd: number;
  swarmCostUsd: number;
  defaultSwarmSide: "A" | "B";
  soloTake: DirectorTake;
  swarmWinnerId: string;
  swarmTakes: DirectorTake[];
  productionNotes: {
    totalClipCount: number;
    totalVideoSpendUsd: number;
    posterSpendUsd: number;
    modelsUsed: string[];
  };
}

export interface ChallengesCatalog {
  generatedAt: string;
  currency: "USD";
  pricingNote: string;
  challenges: Challenge[];
}

export type Side = "A" | "B";

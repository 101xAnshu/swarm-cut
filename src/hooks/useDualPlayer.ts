"use client";

import { useCallback, useEffect, useState } from "react";

export type AudioFocus = "off" | "A" | "B";

export interface DualPlayer {
  setA: (el: HTMLVideoElement | null) => void;
  setB: (el: HTMLVideoElement | null) => void;
  playing: boolean;
  audio: AudioFocus;
  timeA: number;
  timeB: number;
  toggle: () => void;
  play: () => void;
  pause: () => void;
  restart: () => void;
  cycleAudio: () => void;
}

const DRIFT_SEC = 0.25;

/** Two muted, looping videos that start, pause and seek together. Cut A is the clock. */
export function useDualPlayer(): DualPlayer {
  const [a, setA] = useState<HTMLVideoElement | null>(null);
  const [b, setB] = useState<HTMLVideoElement | null>(null);
  const [playing, setPlaying] = useState(true);
  const [audio, setAudio] = useState<AudioFocus>("off");
  const [timeA, setTimeA] = useState(0);
  const [timeB, setTimeB] = useState(0);

  const play = useCallback(() => {
    for (const v of [a, b]) v?.play().catch(() => undefined);
    setPlaying(true);
  }, [a, b]);

  const pause = useCallback(() => {
    for (const v of [a, b]) v?.pause();
    setPlaying(false);
  }, [a, b]);

  const toggle = useCallback(() => (playing ? pause() : play()), [playing, pause, play]);

  const restart = useCallback(() => {
    for (const v of [a, b]) {
      if (v) v.currentTime = 0;
    }
    play();
  }, [a, b, play]);

  const cycleAudio = useCallback(() => setAudio((cur) => (cur === "off" ? "A" : cur === "A" ? "B" : "off")), []);

  useEffect(() => setTimeA(a?.currentTime ?? 0), [a]);
  useEffect(() => setTimeB(b?.currentTime ?? 0), [b]);

  useEffect(() => {
    if (a) a.muted = audio !== "A";
    if (b) b.muted = audio !== "B";
  }, [a, b, audio]);

  useEffect(() => {
    if (!a || !b) return;
    const onTimeA = () => {
      setTimeA(a.currentTime);
      const nearLoop = a.duration > 0 && a.currentTime > a.duration - 0.4;
      if (!b.paused && !nearLoop && b.readyState >= 2 && Math.abs(a.currentTime - b.currentTime) > DRIFT_SEC) {
        b.currentTime = Math.min(a.currentTime, Math.max(0, (b.duration || a.currentTime) - 0.05));
      }
    };
    const onTimeB = () => setTimeB(b.currentTime);
    const onPlay = () => setPlaying(true);
    const onPause = () => setPlaying(false);
    a.addEventListener("play", onPlay);
    a.addEventListener("pause", onPause);
    const onSeekedLoop = () => {
      if (a.currentTime < 0.15 && b.currentTime > 0.5) b.currentTime = 0;
    };
    a.addEventListener("timeupdate", onTimeA);
    a.addEventListener("seeked", onSeekedLoop);
    b.addEventListener("timeupdate", onTimeB);
    return () => {
      a.removeEventListener("timeupdate", onTimeA);
      a.removeEventListener("seeked", onSeekedLoop);
      b.removeEventListener("timeupdate", onTimeB);
      a.removeEventListener("play", onPlay);
      a.removeEventListener("pause", onPause);
    };
  }, [a, b]);

  return { setA, setB, playing, audio, timeA, timeB, toggle, play, pause, restart, cycleAudio };
}

"use client";

import { useCallback, useEffect, useState } from "react";

export interface Narrator {
  setAudio: (el: HTMLAudioElement | null) => void;
  playing: boolean;
  failed: boolean;
  progress: number;
  toggle: () => void;
  stop: () => void;
}

export function useNarrator(src: string | null): Narrator {
  const [el, setAudio] = useState<HTMLAudioElement | null>(null);
  const [playing, setPlaying] = useState(false);
  const [failed, setFailed] = useState(false);
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    setPlaying(false);
    setFailed(!src);
    setProgress(0);
  }, [src]);

  useEffect(() => {
    if (!el) return;
    const onPlay = () => setPlaying(true);
    const onStop = () => setPlaying(false);
    const onError = () => {
      setFailed(true);
      setPlaying(false);
    };
    const onTime = () => setProgress(el.duration > 0 ? el.currentTime / el.duration : 0);
    el.addEventListener("play", onPlay);
    el.addEventListener("pause", onStop);
    el.addEventListener("ended", onStop);
    el.addEventListener("error", onError);
    el.addEventListener("timeupdate", onTime);
    return () => {
      el.removeEventListener("play", onPlay);
      el.removeEventListener("pause", onStop);
      el.removeEventListener("ended", onStop);
      el.removeEventListener("error", onError);
      el.removeEventListener("timeupdate", onTime);
    };
  }, [el]);

  const toggle = useCallback(() => {
    if (!el || failed) return;
    if (el.paused) el.play().catch(() => setFailed(true));
    else el.pause();
  }, [el, failed]);

  const stop = useCallback(() => {
    if (!el) return;
    el.pause();
    el.currentTime = 0;
  }, [el]);

  return { setAudio, playing, failed, progress, toggle, stop };
}

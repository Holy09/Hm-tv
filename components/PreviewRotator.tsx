"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Hls from "hls.js";
import { ChevronLeft, ChevronRight, Play } from "lucide-react";
import type { CatalogChannel } from "@/lib/types";
import styles from "./PreviewRotator.module.css";

const SHOW_MS = 12000;
const TUNE_MS = 9000;

/** Muted, low-quality live previews that rotate through the given channels. */
export function PreviewRotator({ channels, onWatch, className }: { channels: CatalogChannel[]; onWatch: (c: CatalogChannel) => void; className?: string }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [index, setIndex] = useState(0);
  const [bad, setBad] = useState<Set<string>>(() => new Set());
  const [live, setLive] = useState(false);
  const [paused, setPaused] = useState(false);

  const pool = useMemo(() => channels.filter((c) => c.streams.length > 0 && !bad.has(c.id)), [channels, bad]);
  const current = pool.length ? pool[index % pool.length] : null;
  const go = (step: number) => pool.length && setIndex((i) => (((i + step) % pool.length) + pool.length) % pool.length);

  useEffect(() => {
    const onVis = () => setPaused(document.hidden);
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, []);

  useEffect(() => {
    const video = videoRef.current;
    if (!video || !current || paused) return;
    setLive(false);
    let hls: Hls | null = null;
    let showTimer = 0;
    const fail = () => {
      window.clearTimeout(tuneTimer);
      setBad((b) => new Set(b).add(current.id));
    };
    const tuneTimer = window.setTimeout(fail, TUNE_MS);
    const onPlaying = () => {
      window.clearTimeout(tuneTimer);
      setLive(true);
      window.clearTimeout(showTimer);
      showTimer = window.setTimeout(() => setIndex((i) => i + 1), SHOW_MS);
    };
    const onCanPlay = () => video.play().catch(() => {});
    video.muted = true;
    video.addEventListener("playing", onPlaying);
    video.addEventListener("canplay", onCanPlay);
    const url = current.streams[0].url;
    if (Hls.isSupported()) {
      hls = new Hls({ startLevel: 0, capLevelToPlayerSize: true, maxBufferLength: 6, manifestLoadingMaxRetry: 0 });
      hls.on(Hls.Events.ERROR, (_e, d) => d.fatal && fail());
      hls.loadSource(url);
      hls.attachMedia(video);
    } else if (video.canPlayType("application/vnd.apple.mpegurl")) {
      video.src = url;
      video.addEventListener("error", fail, { once: true });
    } else fail();
    return () => {
      window.clearTimeout(tuneTimer);
      window.clearTimeout(showTimer);
      video.removeEventListener("playing", onPlaying);
      video.removeEventListener("canplay", onCanPlay);
      video.removeEventListener("error", fail);
      hls?.destroy();
      video.removeAttribute("src");
      video.load();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [current?.id, paused]);

  if (!current) {
    return (
      <div className={`${styles.frame} ${styles.bars} ${className ?? ""}`} aria-hidden>
        {Array.from({ length: 7 }).map((_, i) => <i key={i} />)}
      </div>
    );
  }
  const dots = Math.min(pool.length, 8);
  const pos = index % pool.length;
  return (
    <div className={`${styles.frame} ${className ?? ""}`}>
      <video ref={videoRef} className={styles.video} muted playsInline autoPlay aria-label={`Preview of ${current.name}`} />
      {!live && <div className={styles.static} aria-hidden />}
      <button type="button" className={styles.hit} onClick={() => onWatch(current)} aria-label={`Watch ${current.name}`} />
      <span className={styles.badge}><b className={live ? styles.dotLive : styles.dotTuning} />{live ? "Live preview" : "Tuning in…"}</span>
      <div className={styles.bottom}>
        <div className={styles.info}>
          {current.logo && <img src={current.logo} alt="" className={styles.logo} referrerPolicy="no-referrer" />}
          <strong>{current.name}</strong>
        </div>
        <div className={styles.controls}>
          <button type="button" className={styles.nav} onClick={() => go(-1)} aria-label="Previous channel"><ChevronLeft size={18} /></button>
          <button type="button" className={styles.watch} onClick={() => onWatch(current)}><Play size={15} fill="currentColor" /> Watch</button>
          <button type="button" className={styles.nav} onClick={() => go(1)} aria-label="Next channel"><ChevronRight size={18} /></button>
        </div>
      </div>
      <div className={styles.dots} aria-hidden>
        {Array.from({ length: dots }).map((_, i) => <i key={i} className={i === pos % dots ? styles.dotOn : ""} />)}
      </div>
    </div>
  );
}

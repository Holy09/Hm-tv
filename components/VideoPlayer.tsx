"use client";

import { useEffect, useRef, useState } from "react";
import { Maximize } from "lucide-react";
import Hls from "hls.js";
import styles from "./VideoPlayer.module.css";

type Props = {
  urls: string[];
  live?: boolean;
  poster?: string | null;
  className?: string;
};

const isHls = (u: string) => /\.m3u8(\?|$)/i.test(u);

/** Plays HLS (live TV, Cloudflare Stream) or plain video files, trying each source in turn. */
export function VideoPlayer({ urls, live = true, poster, className }: Props) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [index, setIndex] = useState(0);
  const [state, setState] = useState<"loading" | "playing" | "failed">("loading");
  const [mutedHint, setMutedHint] = useState(false);
  const key = urls.join("|");
  const frameRef = useRef<HTMLDivElement>(null);

  const toggleFull = () => {
    const el = frameRef.current;
    if (!el) return;
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    else el.requestFullscreen?.().catch(() => videoRef.current?.requestFullscreen?.().catch(() => {}));
  };

  // Remote control: OK = full screen, Play/Pause keys, arrows seek in full screen (movies only).
  const onKey = (e: React.KeyboardEvent) => {
    const v = videoRef.current;
    if (!v) return;
    if ((e.key === "Enter" || e.key === " ") && e.target === frameRef.current) { e.preventDefault(); toggleFull(); }
    else if (e.key === "MediaPlayPause" || e.key === "MediaPlay" || e.key === "MediaPause") { e.preventDefault(); if (v.paused) v.play().catch(() => {}); else v.pause(); }
    else if (document.fullscreenElement && !live && (e.key === "ArrowRight" || e.key === "ArrowLeft" || e.key === "MediaFastForward" || e.key === "MediaRewind")) {
      e.preventDefault();
      v.currentTime = Math.max(0, v.currentTime + (e.key === "ArrowRight" || e.key === "MediaFastForward" ? 10 : -10));
    }
  };

  useEffect(() => setIndex(0), [key]);

  useEffect(() => {
    const video = videoRef.current;
    const url = urls[index];
    if (!video) return;
    if (!url) {
      setState("failed");
      return;
    }
    setState("loading");
    setMutedHint(false);
    let hls: Hls | null = null;
    let done = false;
    const next = () => {
      if (done) return;
      done = true;
      setIndex((i) => i + 1);
    };
    const timer = window.setTimeout(next, live ? 20000 : 45000);
    const onPlaying = () => {
      window.clearTimeout(timer);
      setState("playing");
    };
    const start = () => {
      onPlaying();
      video.muted = false;
      video.play().catch(() => {
        video.muted = true;
        setMutedHint(true);
        video.play().catch(() => {});
      });
    };
    // Movies on slow connections: once the file answers, stop the "give up" timer.
    const onMeta = () => { if (!live) window.clearTimeout(timer); };
    video.addEventListener("playing", onPlaying);
    video.addEventListener("loadedmetadata", onMeta);
    video.addEventListener("canplay", start, { once: true });

    if (isHls(url) && Hls.isSupported()) {
      hls = new Hls({ enableWorker: true, lowLatencyMode: live, manifestLoadingMaxRetry: 1 });
      hls.on(Hls.Events.ERROR, (_e, data) => data.fatal && next());
      hls.loadSource(url);
      hls.attachMedia(video);
    } else {
      video.src = url;
      video.addEventListener("error", next, { once: true });
    }

    return () => {
      done = true;
      window.clearTimeout(timer);
      video.removeEventListener("playing", onPlaying);
      video.removeEventListener("loadedmetadata", onMeta);
      video.removeEventListener("canplay", start);
      video.removeEventListener("error", next);
      hls?.destroy();
      video.removeAttribute("src");
      video.load();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, index]);

  return (
    <div ref={frameRef} className={`${styles.frame} ${className ?? ""}`} tabIndex={0} onKeyDown={onKey} aria-label="Video player. Press OK for full screen.">
      <video ref={videoRef} className={styles.video} controls playsInline autoPlay poster={poster ?? undefined} tabIndex={-1} onDoubleClick={toggleFull} />
      {state === "playing" && (
        <button type="button" className={styles.full} onClick={toggleFull} aria-label="Full screen">
          <Maximize size={18} /> <span>Full screen</span>
        </button>
      )}
      {mutedHint && state === "playing" && (
        <button
          type="button"
          className={styles.unmute}
          onClick={() => {
            const v = videoRef.current;
            if (v) {
              v.muted = false;
              v.play().catch(() => {});
            }
            setMutedHint(false);
          }}
        >
          Tap to unmute
        </button>
      )}
      {state === "loading" && (
        <div className={styles.overlay}>
          <span className={styles.spinner} aria-hidden />
          <span>{live ? "Tuning in" : "Loading"}{urls.length > 1 ? ` (source ${Math.min(index + 1, urls.length)} of ${urls.length})` : ""}…</span>
        </div>
      )}
      {state === "failed" && (
        <div className={styles.overlay}>
          <strong>{live ? "This channel is off air right now" : "This video can't play right now"}</strong>
          <span>{live ? "The broadcaster's free stream isn't responding. Try again later or pick another channel." : "If it was just uploaded, it may still be processing. Try again in a few minutes."}</span>
          <button type="button" className={styles.retry} onClick={() => setIndex(0)}>Try again</button>
        </div>
      )}
    </div>
  );
}

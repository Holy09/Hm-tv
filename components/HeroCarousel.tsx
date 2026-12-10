"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Play } from "lucide-react";
import type { Movie } from "@/lib/types";
import { genreName, vjName } from "@/lib/genres";
import { posterOf } from "./PosterCard";
import styles from "./HeroCarousel.module.css";

/** Full-width banner that swipes and rotates through featured movies. */
export function HeroCarousel({ movies }: { movies: Movie[] }) {
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState(0);
  const [hold, setHold] = useState(false);

  const goTo = (i: number) => {
    const el = ref.current;
    if (!el) return;
    el.scrollTo({ left: i * el.clientWidth, behavior: "smooth" });
  };

  useEffect(() => {
    if (hold || movies.length < 2) return;
    const t = window.setTimeout(() => goTo((pos + 1) % movies.length), 6500);
    return () => window.clearTimeout(t);
  }, [pos, hold, movies.length]);

  const onScroll = () => {
    const el = ref.current;
    if (el) setPos(Math.round(el.scrollLeft / el.clientWidth));
  };

  return (
    <section className={styles.hero} onPointerDown={() => setHold(true)} onPointerUp={() => setTimeout(() => setHold(false), 4000)}>
      <div ref={ref} className={styles.track} onScroll={onScroll}>
        {movies.map((m) => {
          const img = m.backdrop_url ?? posterOf(m);
          // Small images (posters, Internet Archive thumbnails) would look blurry stretched full width:
          // show them softly in the background and sharp as a poster in front.
          const small = !!img && (img === posterOf(m) || /archive\.org\/services\/img\//.test(img));
          const poster = posterOf(m);
          return (
            <article key={m.id} className={styles.slide}>
              {img && <img src={img} alt="" className={`${styles.bg} ${small ? styles.soft : ""}`} />}
              <div className={styles.shade} />
              {small && poster && <img src={poster} alt="" className={styles.poster} />}
              <div className={styles.text}>
                <h2>{m.title}</h2>
                <p className={styles.meta}>
                  {[m.is_ugandan ? "Ugandan" : null, m.translated ? `Translated${vjName(m.vj_name) ? ` by VJ ${vjName(m.vj_name)}` : ""}` : null, genreName(m.genre), m.year]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
                {m.description && <p className={styles.desc}>{m.description}</p>}
                <Link href={`/movies/${m.id}`} className="btn">
                  <Play size={16} fill="currentColor" /> Watch now
                </Link>
              </div>
            </article>
          );
        })}
      </div>
      {movies.length > 1 && (
        <div className={styles.dots}>
          {movies.map((m, i) => (
            <button key={m.id} type="button" aria-label={`Show ${m.title}`} className={i === pos ? styles.on : ""} onClick={() => goTo(i)} />
          ))}
        </div>
      )}
    </section>
  );
}

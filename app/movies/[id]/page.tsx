"use client";

import { useMemo } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, ExternalLink } from "lucide-react";
import { useMovies } from "@/lib/data";
import { genreName, vjName } from "@/lib/genres";
import { streamUrls } from "@/lib/uploads";
import { VideoPlayer } from "@/components/VideoPlayer";
import { MovieRow } from "@/components/MovieRow";
import { posterOf } from "@/components/PosterCard";

const isYouTube = (u: string) => /youtube\.com|youtu\.be/i.test(u);

export default function MoviePage() {
  const { id } = useParams<{ id: string }>();
  const { data, isLoading } = useMovies();
  const movie = data?.find((m) => String(m.id) === id);
  const related = useMemo(
    () => (data ?? []).filter((m) => movie && m.id !== movie.id && !m.hidden && (m.genre === movie.genre || m.translated === movie.translated)),
    [data, movie],
  );

  if (isLoading) return <main className="page"><div className="skel" style={{ aspectRatio: "16/9" }} /></main>;
  if (!movie) {
    return (
      <main className="page">
        <div className="empty"><strong>Movie not found</strong><p>It may have been removed.</p><Link href="/movies" className="btn sm">Browse movies</Link></div>
      </main>
    );
  }

  const src = movie.stream_uid ? streamUrls(movie.stream_uid).hls : movie.video_url;
  const poster = movie.backdrop_url ?? posterOf(movie);

  return (
    <main className="page">
      <title>{`${movie.title} · H.M TV`}</title>
      <Link href="/movies" className="btn ghost sm" style={{ paddingLeft: 0 }}><ArrowLeft size={16} /> Movies</Link>
      <div style={{ marginTop: 8 }}>
        {src && !isYouTube(src) ? (
          <VideoPlayer urls={[src]} live={false} poster={poster} />
        ) : (
          <div style={{ position: "relative", aspectRatio: "16/9", borderRadius: 14, overflow: "hidden", background: "var(--wine)" }}>
            {poster && <img src={poster} alt="" style={{ width: "100%", height: "100%", objectFit: "cover", opacity: 0.6 }} />}
            <div style={{ position: "absolute", inset: 0, display: "grid", placeItems: "center", textAlign: "center", padding: 16 }}>
              {src ? (
                <a href={src} target="_blank" rel="noopener noreferrer" className="btn">Watch on YouTube <ExternalLink size={16} /></a>
              ) : (
                <strong style={{ fontFamily: "var(--display)", fontSize: "1.3rem" }}>Coming soon</strong>
              )}
            </div>
          </div>
        )}
      </div>
      <section style={{ marginTop: 16, display: "grid", gap: 8 }}>
        <h1 style={{ fontSize: "clamp(1.6rem, 5vw, 2.4rem)" }}>{movie.title}</h1>
        <p style={{ margin: 0, color: "var(--gold)", fontWeight: 600 }}>
          {[
            movie.is_ugandan ? "Ugandan" : null,
            movie.translated ? `Translated${vjName(movie.vj_name) ? ` by VJ ${vjName(movie.vj_name)}` : ""}` : "Not translated",
            genreName(movie.genre),
            movie.language,
            movie.year,
            movie.duration_min ? `${movie.duration_min} min` : null,
          ].filter(Boolean).join(" · ")}
        </p>
        {movie.description && <p style={{ margin: 0, maxWidth: "68ch", color: "#d8d5cc" }}>{movie.description}</p>}
      </section>
      <MovieRow title="More like this" movies={related} />
    </main>
  );
}

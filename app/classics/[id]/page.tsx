"use client";

import { useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, Plus, Check } from "lucide-react";
import { useArchiveFilm } from "@/lib/archive";
import { useAuth } from "@/lib/auth";
import { useInvalidate, useMovies } from "@/lib/data";
import { supabase } from "@/lib/supabase";
import { MOVIE_GENRES } from "@/lib/genres";
import { VideoPlayer } from "@/components/VideoPlayer";

export default function ClassicPage() {
  const { id: raw } = useParams<{ id: string }>();
  const id = decodeURIComponent(raw ?? "");
  const { data: film, isLoading, error } = useArchiveFilm(id);
  const { isAdmin } = useAuth();
  const movies = useMovies();
  const inv = useInvalidate();
  const [genre, setGenre] = useState("drama");
  const [state, setState] = useState<"idle" | "saving" | "done" | string>("idle");
  const already = !!film?.video && (movies.data ?? []).some((m) => m.video_url === film.video);

  const addToMovies = async () => {
    if (!film?.video) return;
    setState("saving");
    const { error: e } = await supabase().from("movies").insert({
      title: film.title, description: film.description?.slice(0, 2000) ?? null, year: film.year, duration_min: film.minutes,
      genre, language: "English", is_ugandan: false, translated: false,
      poster_url: film.poster, backdrop_url: film.poster, video_url: film.video,
    });
    if (e) setState(e.message);
    else { setState("done"); inv.movies(); }
  };

  if (isLoading) return <main className="page"><div className="skel" style={{ aspectRatio: "16/9" }} /></main>;
  if (error || !film) {
    return (
      <main className="page">
        <div className="empty"><strong>Film not available</strong><p>{(error as Error | null)?.message ?? "It may have been removed."}</p><Link href="/classics" className="btn sm">Browse free classics</Link></div>
      </main>
    );
  }

  return (
    <main className="page">
      <title>{`${film.title} · Free Classics · H.M TV`}</title>
      <Link href="/classics" className="btn ghost sm" style={{ paddingLeft: 0 }}><ArrowLeft size={16} /> Free Classics</Link>
      <div style={{ marginTop: 8 }}>
        {film.video ? (
          <VideoPlayer urls={[film.video]} live={false} poster={film.poster} />
        ) : (
          <div className="empty"><strong>No playable copy</strong><p>This film has no video your device can play.</p></div>
        )}
      </div>
      <section style={{ marginTop: 16, display: "grid", gap: 8 }}>
        <h1 style={{ fontSize: "clamp(1.6rem, 5vw, 2.4rem)" }}>{film.title}</h1>
        <p style={{ margin: 0, color: "var(--gold)", fontWeight: 600 }}>
          {["Free classic", film.year, film.minutes ? `${film.minutes} min` : null].filter(Boolean).join(" · ")}
        </p>
        {film.description && <p style={{ margin: 0, maxWidth: "68ch", color: "#d8d5cc" }}>{film.description.length > 900 ? film.description.slice(0, 900) + "…" : film.description}</p>}
        <p className="muted" style={{ margin: 0, fontSize: ".85rem" }}>
          From the <a href={`https://archive.org/details/${encodeURIComponent(film.id)}`} target="_blank" rel="noopener noreferrer">Internet Archive</a>
          {film.license ? " · free to share" : ""}.
        </p>
        {isAdmin && film.video && (
          <div className="card" style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center", marginTop: 8 }}>
            {already || state === "done" ? (
              <span style={{ display: "inline-flex", gap: 6, alignItems: "center" }}><Check size={16} /> In your Movies list</span>
            ) : (
              <>
                <span>Add to your Movies list as</span>
                <select className="select" style={{ width: "auto" }} value={genre} onChange={(e) => setGenre(e.target.value)} aria-label="Genre">
                  {MOVIE_GENRES.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
                </select>
                <button type="button" className="btn sm" disabled={state === "saving"} onClick={addToMovies}><Plus size={16} /> {state === "saving" ? "Adding…" : "Add"}</button>
                {state !== "idle" && state !== "saving" && <p className="err" style={{ width: "100%", margin: 0 }}>{state}</p>}
              </>
            )}
          </div>
        )}
      </section>
    </main>
  );
}

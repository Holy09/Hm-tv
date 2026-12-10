"use client";

import { Suspense, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { Film, Search } from "lucide-react";
import { useMovies } from "@/lib/data";
import { MOVIE_GENRES } from "@/lib/genres";
import { PosterCard } from "@/components/PosterCard";

const KINDS = [
  { id: "all", label: "All" },
  { id: "ugandan", label: "Ugandan" },
  { id: "translated", label: "Translated (VJ)" },
  { id: "original", label: "Not translated" },
];

function MoviesInner() {
  const params = useSearchParams();
  const router = useRouter();
  const kind = params.get("f") ?? "all";
  const genre = params.get("g") ?? "all";
  const [q, setQ] = useState("");
  const { data, isLoading, error } = useMovies();

  const set = (k: string, v: string) => {
    const p = new URLSearchParams(params.toString());
    if (v === "all") p.delete(k);
    else p.set(k, v);
    router.replace(`/movies${p.toString() ? `?${p}` : ""}`, { scroll: false });
  };

  const list = useMemo(() => {
    let l = (data ?? []).filter((m) => !m.hidden);
    if (kind === "ugandan") l = l.filter((m) => m.is_ugandan);
    if (kind === "translated") l = l.filter((m) => m.translated);
    if (kind === "original") l = l.filter((m) => !m.translated);
    if (genre !== "all") l = l.filter((m) => m.genre === genre);
    const s = q.trim().toLowerCase();
    if (s) l = l.filter((m) => m.title.toLowerCase().includes(s) || (m.vj_name ?? "").toLowerCase().includes(s));
    return l;
  }, [data, kind, genre, q]);

  return (
    <main className="page">
      <h1 className="pageTitle">Movies</h1>
      <Link href="/classics" className="card" style={{ display: "flex", alignItems: "center", gap: 12, padding: "12px 16px", marginBottom: 14, textDecoration: "none", color: "inherit" }}>
        <Film size={22} color="var(--gold)" aria-hidden />
        <span style={{ flex: 1 }}><strong>Free Classics</strong><br /><small className="muted">Thousands of free old films: westerns, comedies, Chaplin and cartoons</small></span>
        <span aria-hidden>›</span>
      </Link>
      <label className="search" style={{ display: "block", marginBottom: 12 }}>
        <Search size={18} aria-hidden />
        <input className="input" type="search" placeholder="Search movies or VJ name" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search movies" />
      </label>
      <div className="chips" role="group" aria-label="Movie type">
        {KINDS.map((k) => (
          <button key={k.id} type="button" className={`chip ${kind === k.id ? "on" : ""}`} onClick={() => set("f", k.id)} aria-pressed={kind === k.id}>
            {k.label}
          </button>
        ))}
      </div>
      <div className="chips" role="group" aria-label="Genre" style={{ margin: "6px 0 18px" }}>
        <button type="button" className={`chip ${genre === "all" ? "on" : ""}`} onClick={() => set("g", "all")}>All genres</button>
        {MOVIE_GENRES.map((g) => (
          <button key={g.id} type="button" className={`chip ${genre === g.id ? "on" : ""}`} onClick={() => set("g", g.id)} aria-pressed={genre === g.id}>
            {g.name}
          </button>
        ))}
      </div>

      {error ? (
        <div className="empty"><strong>Couldn&apos;t load movies</strong><p>{(error as Error).message}</p></div>
      ) : isLoading ? (
        <div className="posterGrid">{Array.from({ length: 9 }).map((_, i) => <div key={i} className="skel" style={{ aspectRatio: "2/3" }} />)}</div>
      ) : list.length === 0 ? (
        <div className="empty">
          <strong>{(data ?? []).length === 0 ? "Movies are coming soon" : "No movies match"}</strong>
          <p>{(data ?? []).length === 0 ? "Check back soon for Ugandan and translated films." : "Try another type, genre or search."}</p>
        </div>
      ) : (
        <div className="posterGrid">{list.map((m) => <PosterCard key={m.id} movie={m} />)}</div>
      )}
    </main>
  );
}

export default function MoviesPage() {
  return (
    <Suspense>
      <MoviesInner />
    </Suspense>
  );
}

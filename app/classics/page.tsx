"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Search } from "lucide-react";
import { ARCHIVE_GENRES, useArchiveFilms } from "@/lib/archive";

function ClassicsInner() {
  const params = useSearchParams();
  const router = useRouter();
  const genre = params.get("g") ?? "all";
  const [text, setText] = useState(params.get("q") ?? "");
  const [q, setQ] = useState(text);
  useEffect(() => {
    const t = window.setTimeout(() => setQ(text), 400);
    return () => window.clearTimeout(t);
  }, [text]);

  const { data, error, isLoading, fetchNextPage, hasNextPage, isFetchingNextPage } = useArchiveFilms(q, genre);
  const films = data?.pages.flatMap((p) => p.films) ?? [];
  const total = data?.pages[0]?.total ?? 0;

  const setGenre = (g: string) => {
    const p = new URLSearchParams(params.toString());
    if (g === "all") p.delete("g");
    else p.set("g", g);
    router.replace(`/classics${p.toString() ? `?${p}` : ""}`, { scroll: false });
  };

  return (
    <main className="page">
      <Link href="/movies" className="btn ghost sm" style={{ paddingLeft: 0 }}>← Movies</Link>
      <h1 className="pageTitle">Free Classics</h1>
      <p className="muted" style={{ marginTop: -6 }}>
        Thousands of old films that are free for everyone, from the Internet Archive. Westerns, comedies, Charlie Chaplin, cartoons and more.
      </p>
      <label className="search" style={{ display: "block", margin: "12px 0" }}>
        <Search size={18} aria-hidden />
        <input className="input" type="search" placeholder="Search free classics" value={text} onChange={(e) => setText(e.target.value)} aria-label="Search free classics" />
      </label>
      <div className="chips" role="group" aria-label="Genre" style={{ marginBottom: 18 }}>
        {ARCHIVE_GENRES.map((g) => (
          <button key={g.id} type="button" className={`chip ${genre === g.id ? "on" : ""}`} onClick={() => setGenre(g.id)} aria-pressed={genre === g.id}>
            {g.label}
          </button>
        ))}
      </div>

      {error ? (
        <div className="empty"><strong>Couldn&apos;t load free classics</strong><p>{(error as Error).message}</p></div>
      ) : isLoading ? (
        <div className="posterGrid">{Array.from({ length: 12 }).map((_, i) => <div key={i} className="skel" style={{ aspectRatio: "2/3" }} />)}</div>
      ) : films.length === 0 ? (
        <div className="empty"><strong>No films match</strong><p>Try another word or genre.</p></div>
      ) : (
        <>
          <p className="muted" style={{ margin: "0 0 10px" }}>{total.toLocaleString()} films</p>
          <div className="posterGrid">
            {films.map((f) => (
              <Link key={f.id} href={`/classics/${encodeURIComponent(f.id)}`} className="poster">
                <div className="posterImg"><img src={f.poster} alt="" loading="lazy" /><span className="tag">Free</span></div>
                <strong>{f.title}</strong>
                <small>{f.year ?? "Classic"}</small>
              </Link>
            ))}
          </div>
          {hasNextPage && (
            <div style={{ display: "grid", placeItems: "center", marginTop: 20 }}>
              <button type="button" className="btn outline" disabled={isFetchingNextPage} onClick={() => fetchNextPage()}>
                {isFetchingNextPage ? "Loading…" : "Show more"}
              </button>
            </div>
          )}
        </>
      )}
    </main>
  );
}

export default function ClassicsPage() {
  return (
    <Suspense>
      <ClassicsInner />
    </Suspense>
  );
}

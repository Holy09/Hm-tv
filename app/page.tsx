"use client";

import { useMemo } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Clapperboard } from "lucide-react";
import { useAuth } from "@/lib/auth";
import { useCatalog, useMovies } from "@/lib/data";
import { MOVIE_GENRES } from "@/lib/genres";
import { HeroCarousel } from "@/components/HeroCarousel";
import { PreviewRotator } from "@/components/PreviewRotator";
import { MovieRow } from "@/components/MovieRow";
import { ChannelLogo } from "@/components/ChannelLogo";
import { ClassicsRow } from "@/components/ClassicsRow";

export default function HomePage() {
  const router = useRouter();
  const { isAdmin } = useAuth();
  const { merged } = useCatalog();
  const moviesQ = useMovies();
  const movies = useMemo(() => (moviesQ.data ?? []).filter((m) => !m.hidden), [moviesQ.data]);

  const hero = useMemo(() => {
    const f = movies.filter((m) => m.featured);
    return (f.length ? f : movies).slice(0, 8);
  }, [movies]);

  const liveNow = useMemo(() => {
    if (!merged) return [];
    const feat = merged.visible.filter((c) => c.featured);
    const ug = merged.visible.filter((c) => c.country === "UG" && !c.featured);
    return [...feat, ...ug].slice(0, 24);
  }, [merged]);

  const watch = (id: string) => router.push(`/live?ch=${encodeURIComponent(id)}`);

  return (
    <main className="page">
      {hero.length > 0 ? (
        <HeroCarousel movies={hero} />
      ) : (
        <section style={{ marginTop: 8 }}>
          <PreviewRotator channels={liveNow} onWatch={(c) => watch(c.id)} />
        </section>
      )}

      {liveNow.length > 0 && (
        <section className="row">
          <div className="rowHead">
            <h2><span className="live" style={{ marginRight: 8 }}><b /></span>Live now</h2>
            <Link href="/live">All channels</Link>
          </div>
          <div className="scroller tiles">
            {liveNow.map((c) => (
              <button key={c.id} type="button" className="tile" onClick={() => watch(c.id)}>
                <ChannelLogo src={c.logo} name={c.name} />
                <span className="tileName">{c.name}</span>
              </button>
            ))}
          </div>
        </section>
      )}

      {moviesQ.isLoading ? (
        <div className="row">
          <div className="skel" style={{ height: 24, width: 180, marginBottom: 12 }} />
          <div className="scroller posters">{Array.from({ length: 6 }).map((_, i) => <div key={i} className="skel" style={{ aspectRatio: "2/3" }} />)}</div>
        </div>
      ) : movies.length === 0 ? (
        <section className="row card" style={{ display: "grid", gap: 8, justifyItems: "start" }}>
          <Clapperboard size={28} color="var(--gold)" />
          <h2 style={{ fontSize: "1.4rem" }}>Movies are coming soon</h2>
          <p className="muted" style={{ margin: 0 }}>Ugandan films, VJ-translated movies and more will appear here.</p>
          {isAdmin && <Link href="/admin#movies" className="btn sm">Add your first movie</Link>}
        </section>
      ) : (
        <>
          <MovieRow title="New on H.M TV" movies={movies} href="/movies" />
          <MovieRow title="Ugandan movies" movies={movies.filter((m) => m.is_ugandan)} href="/movies?f=ugandan" />
          <MovieRow title="Translated (VJ)" movies={movies.filter((m) => m.translated)} href="/movies?f=translated" />
          <MovieRow title="Not translated" movies={movies.filter((m) => !m.translated)} href="/movies?f=original" />
          {MOVIE_GENRES.map((g) => (
            <MovieRow key={g.id} title={g.name} movies={movies.filter((m) => m.genre === g.id)} href={`/movies?g=${g.id}`} />
          ))}
        </>
      )}
      <ClassicsRow />
    </main>
  );
}

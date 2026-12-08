import Link from "next/link";
import type { Movie } from "@/lib/types";
import { PosterCard } from "./PosterCard";

export function MovieRow({ title, movies, href }: { title: string; movies: Movie[]; href?: string }) {
  if (!movies.length) return null;
  return (
    <section className="row">
      <div className="rowHead">
        <h2>{title}</h2>
        <span className="count">{movies.length}</span>
        {href && <Link href={href}>See all</Link>}
      </div>
      <div className="scroller posters">
        {movies.slice(0, 20).map((m) => <PosterCard key={m.id} movie={m} />)}
      </div>
    </section>
  );
}

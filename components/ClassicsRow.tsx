"use client";

import Link from "next/link";
import { useArchiveFilms } from "@/lib/archive";

/** A row of free Internet Archive classics, with a link to the full section. */
export function ClassicsRow() {
  const { data, isLoading } = useArchiveFilms("", "all");
  const films = data?.pages[0]?.films.slice(0, 20) ?? [];
  if (!isLoading && !films.length) return null;
  return (
    <section className="row">
      <div className="rowHead">
        <h2>Free Classics</h2>
        <Link href="/classics">See all</Link>
      </div>
      <div className="scroller posters">
        {isLoading
          ? Array.from({ length: 6 }).map((_, i) => <div key={i} className="skel" style={{ aspectRatio: "2/3" }} />)
          : films.map((f) => (
              <Link key={f.id} href={`/classics/${encodeURIComponent(f.id)}`} className="poster">
                <div className="posterImg"><img src={f.poster} alt="" loading="lazy" /><span className="tag">Free</span></div>
                <strong>{f.title}</strong>
                <small>{f.year ?? "Classic"}</small>
              </Link>
            ))}
      </div>
    </section>
  );
}

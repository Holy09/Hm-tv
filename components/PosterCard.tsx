import Link from "next/link";
import type { Movie } from "@/lib/types";
import { genreName, vjName } from "@/lib/genres";
import { streamUrls } from "@/lib/uploads";

export function posterOf(m: Movie) {
  return m.poster_url ?? (m.stream_uid ? streamUrls(m.stream_uid).thumbnail : null);
}

export function PosterCard({ movie }: { movie: Movie }) {
  const img = posterOf(movie);
  return (
    <Link href={`/movies/${movie.id}`} className="poster">
      <div className="posterImg">
        {img ? <img src={img} alt="" loading="lazy" /> : <div className="ph">{movie.title}</div>}
        {movie.translated && <span className="tag">VJ {vjName(movie.vj_name)}</span>}
      </div>
      <strong>{movie.title}</strong>
      <small>
        {[movie.year, genreName(movie.genre)].filter(Boolean).join(" · ")}
      </small>
    </Link>
  );
}

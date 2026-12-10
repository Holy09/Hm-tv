import { requireAdmin } from "@/lib/server/requireAdmin";

/**
 * Movie details from TMDB (posters, banners, descriptions) to fill the admin's movie form.
 * GET ?q=title  → up to 8 matches.   GET ?id=123 → one movie with its length in minutes.
 * Needs TMDB_API_KEY in Vercel (the "API Key" or the "API Read Access Token" from themoviedb.org).
 */
export const dynamic = "force-dynamic";

const IMG = "https://image.tmdb.org/t/p/";
// TMDB genre ids → H.M TV genres.
const GENRES: Record<number, string> = {
  28: "action", 12: "action", 10752: "action", 37: "action", 16: "kids", 35: "comedy", 80: "thriller", 99: "documentary",
  18: "drama", 10751: "family", 14: "family", 36: "drama", 27: "horror", 10402: "drama", 9648: "thriller", 10749: "romance",
  878: "action", 53: "thriller", 10770: "drama",
};
const genreOf = (ids: number[] = []) => ids.map((i) => GENRES[i]).find(Boolean) ?? "drama";

type Raw = {
  id: number; title?: string; original_title?: string; release_date?: string; overview?: string;
  poster_path?: string | null; backdrop_path?: string | null; genre_ids?: number[]; genres?: { id: number }[];
  runtime?: number | null; original_language?: string;
};

const shape = (m: Raw) => ({
  tmdb_id: m.id,
  title: m.title ?? m.original_title ?? "",
  year: m.release_date ? Number(m.release_date.slice(0, 4)) || null : null,
  description: m.overview || null,
  poster_url: m.poster_path ? `${IMG}w500${m.poster_path}` : null,
  backdrop_url: m.backdrop_path ? `${IMG}w1280${m.backdrop_path}` : null,
  genre: genreOf(m.genre_ids ?? m.genres?.map((g) => g.id)),
  duration_min: m.runtime ?? null,
});

export async function GET(request: Request) {
  const auth = await requireAdmin(request);
  if (!auth.ok) return Response.json({ error: auth.error }, { status: auth.status });

  const key = process.env.TMDB_API_KEY?.trim();
  if (!key) return Response.json({ error: "TMDB isn't set up yet: add TMDB_API_KEY in Vercel." }, { status: 500 });
  const bearer = key.startsWith("eyJ");
  const call = async (path: string, params: Record<string, string>) => {
    const u = new URL(`https://api.themoviedb.org/3/${path}`);
    for (const [k, v] of Object.entries(params)) u.searchParams.set(k, v);
    if (!bearer) u.searchParams.set("api_key", key);
    const r = await fetch(u, { headers: bearer ? { Authorization: `Bearer ${key}` } : {}, cache: "no-store" });
    if (r.status === 401) throw new Error("TMDB didn't accept the key. Check TMDB_API_KEY in Vercel.");
    if (!r.ok) throw new Error(`TMDB answered ${r.status}`);
    return r.json();
  };

  const url = new URL(request.url);
  try {
    const id = url.searchParams.get("id");
    if (id) {
      if (!/^\d+$/.test(id)) return Response.json({ error: "Bad id" }, { status: 400 });
      return Response.json(shape(await call(`movie/${id}`, { language: "en-US" })));
    }
    const q = url.searchParams.get("q")?.trim();
    if (!q) return Response.json({ results: [] });
    const j = await call("search/movie", { query: q.slice(0, 100), include_adult: "false", language: "en-US" });
    return Response.json({ results: (j.results as Raw[]).slice(0, 8).map(shape) });
  } catch (e) {
    return Response.json({ error: e instanceof Error ? e.message : "TMDB failed" }, { status: 502 });
  }
}

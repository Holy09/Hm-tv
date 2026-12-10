"use client";

import { useInfiniteQuery, useQuery } from "@tanstack/react-query";

/**
 * Free, legal classic films from the Internet Archive (archive.org "feature_films" collection,
 * mostly public domain). Called straight from the viewer's browser: no key, no server cost.
 */

export type ArchiveFilm = { id: string; title: string; year: number | null; description: string | null; poster: string };
export type ArchiveDetail = ArchiveFilm & { video: string | null; minutes: number | null; license: string | null };

export const ARCHIVE_GENRES = [
  { id: "all", label: "All", q: "" },
  { id: "comedy", label: "Comedy", q: "comedy" },
  { id: "drama", label: "Drama", q: "drama" },
  { id: "western", label: "Western", q: "western" },
  { id: "horror", label: "Horror", q: "horror" },
  { id: "scifi", label: "Sci-fi", q: "\"science fiction\" OR sci-fi" },
  { id: "crime", label: "Crime", q: "crime OR noir OR mystery" },
  { id: "action", label: "Action", q: "action OR adventure OR war" },
  { id: "animation", label: "Cartoons", q: "animation OR cartoon" },
  { id: "silent", label: "Silent films", q: "silent" },
];

const PAGE = 36;
// Keep the section family-friendly: leave out adult and exploitation titles.
const EXCLUDE = "-subject:(sex OR sexploitation OR nudity OR nudist OR erotic OR adult OR exploitation OR burlesque OR stag) -title:(sex OR nudist OR nude OR striptease OR teaserama)";
const BLOCK = /\b(sex|nud(e|ist|ity)|erotic|strip|tease|stag|burlesque|madness|molester|naked)\b/i;

const poster = (id: string) => `https://archive.org/services/img/${encodeURIComponent(id)}`;
const yearOf = (v: unknown) => {
  const n = parseInt(String(Array.isArray(v) ? v[0] : v ?? ""), 10);
  return Number.isFinite(n) && n > 1880 && n < 2100 ? n : null;
};
const textOf = (v: unknown) => {
  const s = Array.isArray(v) ? v[0] : v;
  if (typeof s !== "string") return null;
  const plain = s.replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();
  return plain || null;
};

async function search(page: number, q: string, genre: string): Promise<{ films: ArchiveFilm[]; total: number }> {
  const g = ARCHIVE_GENRES.find((x) => x.id === genre)?.q;
  const parts = ["collection:(feature_films)", "mediatype:(movies)", EXCLUDE];
  if (g) parts.push(`subject:(${g})`);
  const term = q.trim().replace(/[():"\\]/g, " ").trim();
  if (term) parts.push(`title:(${term})`);
  const p = new URLSearchParams({ q: parts.join(" AND "), rows: String(PAGE), page: String(page), output: "json" });
  for (const f of ["identifier", "title", "year", "description"]) p.append("fl[]", f);
  p.append("sort[]", "downloads desc");
  const r = await fetch(`https://archive.org/advancedsearch.php?${p}`);
  if (!r.ok) throw new Error("The free movie library isn't answering. Try again in a moment.");
  const j = await r.json();
  const docs: Record<string, unknown>[] = j.response?.docs ?? [];
  const films = docs
    .map((d) => ({ id: String(d.identifier), title: textOf(d.title) ?? String(d.identifier), year: yearOf(d.year), description: textOf(d.description), poster: poster(String(d.identifier)) }))
    .filter((f) => !BLOCK.test(f.title));
  return { films, total: j.response?.numFound ?? 0 };
}

export function useArchiveFilms(q: string, genre: string) {
  return useInfiniteQuery({
    queryKey: ["archive", q.trim().toLowerCase(), genre],
    queryFn: ({ pageParam }) => search(pageParam, q, genre),
    initialPageParam: 1,
    getNextPageParam: (last, all) => (all.length * PAGE < last.total ? all.length + 1 : undefined),
    staleTime: 60 * 60 * 1000,
  });
}

type ArchiveFile = { name: string; format?: string; length?: string; size?: string };

/** Picks the best browser-playable MP4 (prefers the smaller 512kb copy, which streams well on mobile data). */
function bestVideo(files: ArchiveFile[]): ArchiveFile | null {
  const mp4 = files.filter((f) => /\.mp4$/i.test(f.name));
  const score = (f: ArchiveFile) => (/512kb/i.test(f.name) ? 3 : /h\.?264|ia\.mp4/i.test(f.name + (f.format ?? "")) ? 2 : 1);
  return mp4.sort((a, b) => score(b) - score(a) || Number(a.size ?? 0) - Number(b.size ?? 0))[0] ?? null;
}

export async function getArchiveFilm(id: string): Promise<ArchiveDetail> {
  const r = await fetch(`https://archive.org/metadata/${encodeURIComponent(id)}`);
  if (!r.ok) throw new Error("Couldn't load this film.");
  const j = await r.json();
  if (!j.metadata) throw new Error("This film isn't available.");
  const m = j.metadata as Record<string, unknown>;
  const f = bestVideo(j.files ?? []);
  const len = f?.length ? parseFloat(f.length.includes(":") ? String(f.length.split(":").reduce((a, b) => a * 60 + Number(b), 0)) : f.length) : NaN;
  return {
    id,
    title: textOf(m.title) ?? id,
    year: yearOf(m.year ?? m.date),
    description: textOf(m.description),
    poster: poster(id),
    video: f ? `https://archive.org/download/${encodeURIComponent(id)}/${f.name.split("/").map(encodeURIComponent).join("/")}` : null,
    minutes: Number.isFinite(len) && len > 0 ? Math.round(len / 60) : null,
    license: typeof m.licenseurl === "string" ? m.licenseurl : null,
  };
}

export function useArchiveFilm(id: string) {
  return useQuery({ queryKey: ["archive-film", id], queryFn: () => getArchiveFilm(id), staleTime: 60 * 60 * 1000, enabled: !!id });
}

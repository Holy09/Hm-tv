export const MOVIE_GENRES = [
  { id: "action", name: "Action" },
  { id: "drama", name: "Drama" },
  { id: "comedy", name: "Comedy" },
  { id: "romance", name: "Romance" },
  { id: "thriller", name: "Thriller" },
  { id: "horror", name: "Horror" },
  { id: "family", name: "Family" },
  { id: "kids", name: "Kids & animation" },
  { id: "documentary", name: "Documentary" },
  { id: "series", name: "Series" },
];

export const genreName = (id: string) => MOVIE_GENRES.find((g) => g.id === id)?.name ?? id;

export const LOGO_URL = "/logo.png";

/** The VJ's name without a leading "VJ", so labels never read "VJ VJ Junior". */
export const vjName = (name: string | null | undefined) => (name ?? "").replace(/^\s*vj\.?\s+/i, "").trim();

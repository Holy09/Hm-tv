import type { Channel, Directory, OfflineChannel } from "@/lib/types";

// Built per request but cached by Vercel's CDN for 6 hours (same for every visitor).
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const API = "https://iptv-org.github.io/api/";

type RawChannel = {
  id: string; name: string; country: string; categories: string[];
  is_nsfw: boolean; closed: string | null; website: string | null; logo?: string | null;
};
type RawStream = {
  channel: string | null; url: string; quality: string | null; labels?: string[];
  user_agent: string | null; referrer: string | null;
};
type RawLogo = { channel: string; feed: string | null; in_use?: boolean; url: string };

async function load<T>(name: string): Promise<T> {
  const res = await fetch(API + name + ".json", { cache: "no-store" });
  if (!res.ok) throw new Error(`Channel directory returned ${res.status} for ${name}`);
  return (await res.json()) as T;
}

export async function GET() {
  try {
    const [channels, streams, logos, countries, categories] = await Promise.all([
      load<RawChannel[]>("channels"),
      load<RawStream[]>("streams"),
      load<RawLogo[]>("logos"),
      load<{ code: string; name: string; flag: string }[]>("countries"),
      load<{ id: string; name: string }[]>("categories"),
    ]);

    const logoBy = new Map<string, string>();
    for (const l of logos) {
      if (!l.channel || !l.url.startsWith("https")) continue;
      if (!logoBy.has(l.channel) || (!l.feed && l.in_use !== false)) logoBy.set(l.channel, l.url);
    }

    const raw = new Map(channels.map((c) => [c.id, c]));
    const byId = new Map<string, Channel>();
    for (const s of streams) {
      if (!s.channel) continue;
      // Browsers can't play plain http inside an https app, nor send custom headers.
      if (!s.url.startsWith("https://") || s.user_agent || s.referrer) continue;
      const c = raw.get(s.channel);
      if (!c || c.is_nsfw || c.closed) continue;
      let ch = byId.get(c.id);
      if (!ch) {
        ch = {
          id: c.id, name: c.name, country: c.country, categories: c.categories ?? [],
          logo: c.logo ?? logoBy.get(c.id) ?? null, website: c.website ?? null, streams: [],
        };
        byId.set(c.id, ch);
      }
      if (!ch.streams.some((x) => x.url === s.url)) ch.streams.push({ url: s.url, quality: s.quality ?? null, labels: s.labels ?? [] });
    }

    const list = [...byId.values()].sort((a, b) => a.name.localeCompare(b.name));
    const counts = new Map<string, number>();
    for (const c of list) counts.set(c.country, (counts.get(c.country) ?? 0) + 1);

    const ugandaOffline: OfflineChannel[] = channels
      .filter((c) => c.country === "UG" && !c.closed && !c.is_nsfw && !byId.has(c.id))
      .map((c) => ({ id: c.id, name: c.name, logo: c.logo ?? logoBy.get(c.id) ?? null, website: c.website ?? null }))
      .sort((a, b) => a.name.localeCompare(b.name));

    const out: Directory = {
      countries: countries
        .filter((c) => counts.has(c.code))
        .map((c) => ({ ...c, count: counts.get(c.code) ?? 0 }))
        .sort((a, b) => a.name.localeCompare(b.name)),
      categories: categories.filter((c) => c.id !== "xxx").map((c) => ({ id: c.id, name: c.name })).sort((a, b) => a.name.localeCompare(b.name)),
      channels: list,
      ugandaOffline,
      updatedAt: new Date().toISOString(),
    };
    return Response.json(out, {
      headers: { "Cache-Control": "public, max-age=900, s-maxage=21600, stale-while-revalidate=86400" },
    });
  } catch (e) {
    return Response.json({ error: e instanceof Error ? e.message : "Failed" }, { status: 502 });
  }
}

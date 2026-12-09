"use client";

import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { Heart, Search, ExternalLink, X, Star } from "lucide-react";
import { useAuth } from "@/lib/auth";
import { useCatalog, useFavourites } from "@/lib/data";
import { readStore, writeStore } from "@/lib/storage";
import type { CatalogChannel } from "@/lib/types";
import { VideoPlayer } from "@/components/VideoPlayer";
import { PreviewRotator } from "@/components/PreviewRotator";
import { ChannelLogo } from "@/components/ChannelLogo";
import s from "./live.module.css";

type Tab = "uganda" | "world" | "favourites";
const PAGE = 96;
const ORDER = ["news", "sports", "entertainment", "movies", "series", "music", "kids", "religious", "general"];

function LiveInner() {
  const { directory, merged } = useCatalog();
  const { data, isLoading, error, refetch } = directory;
  const { session } = useAuth();
  const { ids: favs, toggleFav } = useFavourites();
  const [tab, setTab] = useState<Tab>("uganda");
  const [country, setCountry] = useState("all");
  const [category, setCategory] = useState("all");
  const [query, setQuery] = useState("");
  const [current, setCurrent] = useState<CatalogChannel | null>(null);
  const [limit, setLimit] = useState(PAGE);
  const playerRef = useRef<HTMLDivElement>(null);
  const params = useSearchParams();
  const router = useRouter();

  useEffect(() => {
    setTab(readStore<Tab>("hmtv.tab", "uganda"));
    setCountry(readStore("hmtv.country", "all"));
  }, []);
  useEffect(() => writeStore("hmtv.tab", tab), [tab]);
  useEffect(() => writeStore("hmtv.country", country), [country]);
  useEffect(() => setLimit(PAGE), [tab, country, category, query]);

  // Open a channel picked on the Home screen (/live?ch=<id>).
  const wanted = params.get("ch");
  useEffect(() => {
    if (!wanted || !merged) return;
    const c = merged.all.find((x) => x.id === wanted);
    if (c) setCurrent(c);
    router.replace("/live", { scroll: false });
  }, [wanted, merged, router]);

  const countryBy = useMemo(() => new Map((data?.countries ?? []).map((c) => [c.code, c])), [data]);
  const catName = useMemo(() => new Map((data?.categories ?? []).map((c) => [c.id, c.name])), [data]);

  const visible = useMemo(() => {
    if (!merged) return [];
    const q = query.trim().toLowerCase();
    let list = merged.visible;
    if (tab === "uganda") list = list.filter((c) => c.country === "UG");
    else if (tab === "favourites") list = list.filter((c) => favs.includes(c.id));
    else if (country !== "all") list = list.filter((c) => c.country === country);
    if (category !== "all") list = list.filter((c) => c.categories.includes(category));
    if (q) list = list.filter((c) => c.name.toLowerCase().includes(q) || (countryBy.get(c.country)?.name.toLowerCase() ?? "").includes(q));
    return list;
  }, [merged, tab, country, category, query, favs, countryBy]);

  const featured = useMemo(() => (merged ? merged.visible.filter((c) => c.featured) : []), [merged]);
  const showFeatured = featured.length > 0 && tab !== "favourites" && !query.trim() && category === "all";
  const ugCount = merged?.visible.filter((c) => c.country === "UG").length ?? 0;
  const ugElsewhere = merged?.watchElsewhere.filter((c) => c.country === "UG") ?? [];
  const previewPool = useMemo(() => {
    if (!merged) return [];
    return [...merged.visible.filter((c) => c.featured), ...merged.visible.filter((c) => c.country === "UG" && !c.featured)].slice(0, 40);
  }, [merged]);

  const groups = useMemo(() => {
    if (category !== "all") return null;
    const by = new Map<string, CatalogChannel[]>();
    for (const c of visible) {
      const k = c.categories[0] ?? "general";
      const l = by.get(k);
      if (l) l.push(c);
      else by.set(k, [c]);
    }
    return [...by.entries()]
      .map(([id, list]) => ({ id, name: catName.get(id) ?? (id === "general" ? "General" : id), list }))
      .sort((a, b) => {
        const ia = ORDER.indexOf(a.id), ib = ORDER.indexOf(b.id);
        if (ia !== -1 || ib !== -1) return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
        return b.list.length - a.list.length;
      });
  }, [visible, category, catName]);
  const perGroup = tab === "world" ? 12 : 60;

  const watch = (c: CatalogChannel) => {
    setCurrent(c);
    requestAnimationFrame(() => {
      playerRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      // On a TV, put the remote's focus on the player so OK goes full screen.
      if (document.documentElement.classList.contains("keynav")) {
        setTimeout(() => playerRef.current?.querySelector<HTMLElement>("[tabindex='0']")?.focus({ preventScroll: true }), 300);
      }
    });
  };

  const tile = (c: CatalogChannel) => {
    const ctry = countryBy.get(c.country);
    return (
      <li key={c.id}>
        <button type="button" className={`tile ${current?.id === c.id ? "on" : ""}`} onClick={() => watch(c)}>
          <ChannelLogo src={c.logo} name={c.name} />
          <span className="tileName">{c.name}</span>
          <span className="tileMeta">
            {tab !== "uganda" && ctry ? `${ctry.flag} ` : ""}
            {c.categories[0] ? catName.get(c.categories[0]) ?? c.categories[0] : "General"}
            {favs.includes(c.id) && <Heart size={12} fill="currentColor" className="fav" />}
          </span>
        </button>
      </li>
    );
  };

  const tabs: { id: Tab; label: string; count?: number }[] = [
    { id: "uganda", label: "🇺🇬 Uganda", count: ugCount },
    { id: "world", label: "World", count: merged?.visible.length },
    { id: "favourites", label: "Favourites", count: favs.length },
  ];

  return (
    <main className="page">
      <div className={s.head}>
        <h1 className="pageTitle" style={{ margin: 0 }}>Live TV</h1>
        <label className={`search ${s.search}`}>
          <Search size={18} aria-hidden />
          <input className="input" type="search" placeholder={tab === "world" ? "Search channels or countries" : "Search channels"} value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Search channels" />
        </label>
      </div>

      <section ref={playerRef} className={s.stage}>
        {current ? (
          <div className={s.now}>
            <VideoPlayer urls={current.streams.map((x) => x.url)} />
            <div className={s.nowMeta}>
              <ChannelLogo src={current.logo} name={current.name} className={s.nowLogo} />
              <div className={s.nowText}>
                <span className="live"><b />Live</span>
                <h2>{current.name}</h2>
                <p>
                  {countryBy.get(current.country)?.flag} {countryBy.get(current.country)?.name ?? current.country}
                  {current.categories.length > 0 && ` · ${current.categories.map((c) => catName.get(c) ?? c).join(", ")}`}
                </p>
              </div>
              <button type="button" className={`btn icon ${favs.includes(current.id) ? "" : "outline"}`} onClick={() => toggleFav(current.id)} aria-label={favs.includes(current.id) ? "Remove from favourites" : "Add to favourites"}>
                <Heart size={18} fill={favs.includes(current.id) ? "currentColor" : "none"} />
              </button>
              <button type="button" className="btn icon ghost" onClick={() => setCurrent(null)} aria-label="Close player"><X size={18} /></button>
            </div>
          </div>
        ) : (
          <div className={s.idle}>
            <PreviewRotator channels={previewPool} onWatch={watch} />
            <div>
              <h2>Live now on H.M TV</h2>
              <p>
                {merged && data ? `${ugCount} Ugandan channels and ${merged.visible.length.toLocaleString()} from ${data.countries.length} countries` : "Loading the channel guide"}, all free live streams published by the broadcasters.
              </p>
              {!session && <p className={s.hint}><Link href="/account">Create a free account</Link> to keep your favourites on every device.</p>}
            </div>
          </div>
        )}
      </section>

      <nav className="chips" aria-label="Channel lists">
        {tabs.map((t) => (
          <button key={t.id} type="button" className={`chip ${tab === t.id ? "on" : ""}`} onClick={() => setTab(t.id)} aria-pressed={tab === t.id}>
            {t.label}
            {t.count !== undefined && <span>{t.count.toLocaleString()}</span>}
          </button>
        ))}
      </nav>

      <div className={s.filters}>
        {tab === "world" && (
          <select className={`select ${s.filter}`} value={country} onChange={(e) => setCountry(e.target.value)} aria-label="Country">
            <option value="all">🌍 All countries</option>
            {data?.countries.map((c) => <option key={c.code} value={c.code}>{c.flag} {c.name} ({c.count})</option>)}
          </select>
        )}
        <select className={`select ${s.filter}`} value={category} onChange={(e) => setCategory(e.target.value)} aria-label="Category">
          <option value="all">All categories</option>
          {data?.categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
        {data && <span className={s.result}>{visible.length.toLocaleString()} channels</span>}
      </div>

      {showFeatured && (
        <section className={s.group}>
          <div className="rowHead"><h2><Star size={18} fill="var(--primary)" color="var(--primary)" /> Featured</h2></div>
          <ul className="grid">{featured.slice(0, 24).map(tile)}</ul>
        </section>
      )}

      {error && !data ? (
        <div className="empty"><strong>Couldn&apos;t load the channel guide</strong><p>{(error as Error).message}</p><button className="btn" onClick={() => refetch()}>Try again</button></div>
      ) : isLoading ? (
        <div className="grid">{Array.from({ length: 12 }).map((_, i) => <div key={i} className="skel" style={{ height: 148 }} />)}</div>
      ) : visible.length === 0 ? (
        <div className="empty">
          <strong>{tab === "favourites" && favs.length === 0 ? "No favourites yet" : "No channels match"}</strong>
          <p>{tab === "favourites" && favs.length === 0 ? "Tap the heart while a channel plays to keep it here." : "Try another search, country or category."}</p>
        </div>
      ) : groups ? (
        <>
          <nav className="chips" aria-label="Jump to category" style={{ marginBottom: 12 }}>
            {groups.map((g) => (
              <a key={g.id} href={`#cat-${g.id}`} className="chip">{g.name} <span>{g.list.length.toLocaleString()}</span></a>
            ))}
          </nav>
          {groups.map((g) => (
            <section key={g.id} id={`cat-${g.id}`} className={s.group}>
              <div className="rowHead">
                <h2>{g.name}</h2>
                <span className="count">{g.list.length.toLocaleString()} channels</span>
                {g.list.length > perGroup && <button type="button" className="link" onClick={() => setCategory(g.id)}>See all</button>}
              </div>
              <ul className="grid">{g.list.slice(0, perGroup).map(tile)}</ul>
            </section>
          ))}
        </>
      ) : (
        <>
          <ul className="grid">{visible.slice(0, limit).map(tile)}</ul>
          {visible.length > limit && (
            <div style={{ display: "flex", justifyContent: "center", marginTop: 24 }}>
              <button type="button" className="btn outline" onClick={() => setLimit((l) => l + PAGE)}>Show more ({(visible.length - limit).toLocaleString()} left)</button>
            </div>
          )}
        </>
      )}

      {tab === "uganda" && data && ugElsewhere.length > 0 && (
        <section className={s.offAir}>
          <h2>Watch these on their official channels</h2>
          <p className="muted">These channels don&apos;t publish a free public stream. Most stream live on their own YouTube channels, so you can watch them there. Showing them inside this app would need a licensing or embed agreement with each station.</p>
          <ul className={s.majors}>
            {ugElsewhere.map((c) => {
              const pay = (c.custom?.note ?? "").toLowerCase().includes("pay tv");
              const yt = (c.custom?.watch_url ?? "").includes("youtube.com");
              return (
                <li key={c.id} className={s.major}>
                  <div><strong>{c.name}</strong>{c.custom?.note && <span>{c.custom.note}</span>}</div>
                  <span className={`${s.flag} ${pay ? s.pay : ""}`}>{pay ? "Pay TV" : "Needs licence"}</span>
                  {c.custom?.watch_url && (
                    <a href={c.custom.watch_url} target="_blank" rel="noopener noreferrer" className="btn secondary sm">{yt ? "YouTube" : "Watch"} <ExternalLink size={14} /></a>
                  )}
                </li>
              );
            })}
          </ul>
          {data.ugandaOffline.length > 0 && (
            <details className={s.others}>
              <summary>{data.ugandaOffline.length} more Ugandan stations with no free stream yet</summary>
              <ul>
                {data.ugandaOffline.map((o) => (
                  <li key={o.id}>{o.website ? <a href={o.website} target="_blank" rel="noopener noreferrer">{o.name}</a> : o.name}</li>
                ))}
              </ul>
            </details>
          )}
        </section>
      )}

      <p className={s.footer}>Channels come from the open iptv-org directory of free streams that broadcasters make public. H.M TV doesn&apos;t host any live TV. Streams can go off air or be blocked in some countries.</p>
    </main>
  );
}

export default function LivePage() {
  return (
    <Suspense>
      <LiveInner />
    </Suspense>
  );
}

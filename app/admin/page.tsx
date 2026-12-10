"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { Film, Pencil, Plus, Search, Star, Trash2, Tv, Upload } from "lucide-react";
import { useAuth } from "@/lib/auth";
import { useCatalog, useInvalidate, useMovies } from "@/lib/data";
import { supabase } from "@/lib/supabase";
import { uploadImage, uploadVideo, streamUrls } from "@/lib/uploads";
import { MOVIE_GENRES, genreName, vjName } from "@/lib/genres";
import type { CatalogChannel, CustomChannel, Movie } from "@/lib/types";
import { Modal } from "@/components/Modal";
import { Switch } from "@/components/Switch";
import { ChannelLogo } from "@/components/ChannelLogo";
import { posterOf } from "@/components/PosterCard";
import s from "./admin.module.css";

export default function AdminPage() {
  const { loading, session, isAdmin } = useAuth();
  if (loading) return <main className="page"><div className="skel" style={{ height: 300 }} /></main>;
  if (!session || !isAdmin) {
    return (
      <main className="page" style={{ maxWidth: 520 }}>
        <div className="empty">
          <strong>Admins only</strong>
          <p>{session ? "Your account isn't an admin. Run make-me-admin.sql in Supabase with your email." : "Log in with the admin account to manage H.M TV."}</p>
          <Link href="/account" className="btn">{session ? "Back to account" : "Log in"}</Link>
        </div>
      </main>
    );
  }
  return (
    <main className="page">
      <h1 className="pageTitle">Manage H.M TV</h1>
      <nav className="chips" style={{ marginBottom: 20 }}>
        <a className="chip" href="#movies"><Film size={14} /> Movies</a>
        <a className="chip" href="#channels"><Tv size={14} /> Your channels</a>
        <a className="chip" href="#directory"><Star size={14} /> Feature or hide channels</a>
      </nav>
      <MoviesAdmin />
      <CustomChannelsAdmin />
      <DirectoryAdmin />
    </main>
  );
}

/* ---------------- Movies ---------------- */

type MovieForm = Omit<Movie, "id" | "created_at"> & { id?: number };
const emptyMovie = (): MovieForm => ({
  title: "", description: "", year: new Date().getFullYear(), duration_min: null, genre: "drama", language: "English",
  is_ugandan: true, translated: false, vj_name: "", poster_url: "", backdrop_url: "", video_url: "", stream_uid: null, featured: false, hidden: false,
});

function MoviesAdmin() {
  const { data: movies = [], isLoading, error } = useMovies();
  const inv = useInvalidate();
  const [form, setForm] = useState<MovieForm | null>(null);
  const [q, setQ] = useState("");
  const uploading = useRef(false);
  const close = () => {
    if (uploading.current && !window.confirm("A video is still uploading. Close and stop the upload?")) return;
    setForm(null);
  };
  const list = movies.filter((m) => !q.trim() || m.title.toLowerCase().includes(q.trim().toLowerCase()) || (m.vj_name ?? "").toLowerCase().includes(q.trim().toLowerCase()));

  return (
    <section id="movies" className={s.section}>
      <div className={s.head}>
        <h2>Movies <span className="muted">{movies.length}</span></h2>
        <button className="btn sm" onClick={() => setForm(emptyMovie())}><Plus size={16} /> Add movie</button>
      </div>
      {movies.length > 6 && (
        <label className="search" style={{ marginBottom: 12, maxWidth: 360 }}>
          <Search size={18} aria-hidden />
          <input className="input" type="search" placeholder="Search movies" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search movies" />
        </label>
      )}
      {error ? <p className="err">{(error as Error).message}</p> : isLoading ? <div className="skel" style={{ height: 120 }} /> : list.length === 0 ? (
        <div className="empty"><strong>No movies yet</strong><p>Add a title with a poster, then upload the film or paste a video link.</p></div>
      ) : (
        <ul className={s.list}>
          {list.map((m) => (
            <li key={m.id} className={s.item}>
              {posterOf(m) ? <img src={posterOf(m)!} alt="" className={s.thumb} /> : <span className={s.thumb} />}
              <div className={s.itemText}>
                <strong>{m.title}</strong>
                <span>
                  {[m.year, genreName(m.genre), m.translated ? `Translated${m.vj_name ? ` · VJ ${vjName(m.vj_name)}` : ""}` : m.language, m.is_ugandan ? "Ugandan" : null].filter(Boolean).join(" · ")}
                </span>
                <span className={s.badges}>
                  {m.featured && <b className={s.badge}>Featured</b>}
                  {m.hidden && <b className={`${s.badge} ${s.muted}`}>Hidden</b>}
                  {!m.stream_uid && !m.video_url && <b className={`${s.badge} ${s.warn}`}>No video</b>}
                </span>
              </div>
              <button className="btn outline icon sm" onClick={() => setForm({ ...m, description: m.description ?? "", vj_name: m.vj_name ?? "", poster_url: m.poster_url ?? "", backdrop_url: m.backdrop_url ?? "", video_url: m.video_url ?? "" })} aria-label={`Edit ${m.title}`}><Pencil size={16} /></button>
            </li>
          ))}
        </ul>
      )}
      <Modal open={!!form} onClose={close} label="Movie">
        {form && <MovieEditor initial={form} onUploading={(v) => { uploading.current = v; }} onDone={() => { setForm(null); inv.movies(); }} />}
      </Modal>
    </section>
  );
}

function ImagePick({ label, hint, value, onChange }: { label: string; hint: string; value: string; onChange: (v: string) => void }) {
  const ref = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  return (
    <div className="field">
      {label} <small>{hint}</small>
      <div className={s.imgRow}>
        {value ? <img src={value} alt="" className={s.imgPrev} /> : <span className={s.imgPrev} />}
        <div style={{ display: "grid", gap: 6, flex: 1, minWidth: 0 }}>
          <input className="input" placeholder="Paste an image link, or upload" value={value} onChange={(e) => onChange(e.target.value)} />
          <button type="button" className="btn secondary sm" disabled={busy} onClick={() => ref.current?.click()}><Upload size={14} /> {busy ? "Uploading…" : "Upload image"}</button>
        </div>
      </div>
      <input ref={ref} type="file" accept="image/*" hidden onChange={async (e) => {
        const f = e.target.files?.[0];
        e.target.value = "";
        if (!f) return;
        setErr(null); setBusy(true);
        try { onChange(await uploadImage(f)); } catch (x) { setErr((x as Error).message); } finally { setBusy(false); }
      }} />
      {err && <p className="err">{err}</p>}
    </div>
  );
}

function MovieEditor({ initial, onDone, onUploading }: { initial: MovieForm; onDone: () => void; onUploading?: (v: boolean) => void }) {
  const [f, setF] = useState<MovieForm>(initial);
  const set = <K extends keyof MovieForm>(k: K, v: MovieForm[K]) => setF((p) => ({ ...p, [k]: v }));
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const [confirmDel, setConfirmDel] = useState(false);
  const cancelRef = useRef<(() => void) | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  // While a video uploads: warn before leaving the page, and stop the upload if the editor closes.
  const uploading = progress !== null;
  useEffect(() => {
    onUploading?.(uploading);
    if (!uploading) return;
    const warn = (e: BeforeUnloadEvent) => { e.preventDefault(); };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [uploading]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => { cancelRef.current?.(); onUploading?.(false); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const pickVideo = async (file: File) => {
    setErr(null);
    setProgress(0);
    const up = uploadVideo(file, setProgress);
    cancelRef.current = up.cancel;
    try {
      const uid = await up.promise;
      setF((p) => ({ ...p, stream_uid: uid, video_url: "" }));
    } catch (x) {
      setErr((x as Error).message);
    } finally {
      setProgress(null);
      cancelRef.current = null;
    }
  };

  const save = async () => {
    if (!f.title.trim()) return setErr("Give the movie a title.");
    if (progress !== null) return setErr("Wait for the video upload to finish.");
    if (!f.stream_uid && !f.video_url?.trim() && !window.confirm("This movie has no video yet, so viewers will see \"Coming soon\". Save anyway?")) return;
    setBusy(true); setErr(null);
    const { id, ...rest } = f;
    const row = {
      ...rest,
      title: f.title.trim(),
      description: f.description?.trim() || null,
      vj_name: f.translated ? vjName(f.vj_name) || null : null,
      poster_url: f.poster_url?.trim() || null,
      backdrop_url: f.backdrop_url?.trim() || null,
      video_url: f.video_url?.trim() || null,
      year: f.year || null,
      duration_min: f.duration_min || null,
      updated_at: new Date().toISOString(),
    };
    const sb = supabase();
    const r = id ? await sb.from("movies").update(row).eq("id", id) : await sb.from("movies").insert(row);
    setBusy(false);
    if (r.error) setErr(r.error.message);
    else onDone();
  };

  const remove = async () => {
    if (!f.id) return;
    setBusy(true);
    const r = await supabase().from("movies").delete().eq("id", f.id);
    setBusy(false);
    if (r.error) setErr(r.error.message);
    else onDone();
  };

  return (
    <>
      <h2>{f.id ? "Edit movie" : "Add a movie"}</h2>
      <div className="form">
        <label className="field">Title<input className="input" value={f.title} onChange={(e) => set("title", e.target.value)} maxLength={140} /></label>
        <TmdbFill title={f.title} onPick={(d) => setF((p) => ({
          ...p,
          title: p.title.trim() ? p.title : d.title,
          description: d.description ?? p.description,
          year: d.year ?? p.year,
          duration_min: d.duration_min ?? p.duration_min,
          genre: d.genre ?? p.genre,
          poster_url: d.poster_url ?? p.poster_url,
          backdrop_url: d.backdrop_url ?? p.backdrop_url,
        }))} />
        <label className="field">Description<textarea className="textarea" rows={3} value={f.description ?? ""} onChange={(e) => set("description", e.target.value)} /></label>
        <div className="pair">
          <label className="field">Genre
            <select className="select" value={f.genre} onChange={(e) => set("genre", e.target.value)}>
              {MOVIE_GENRES.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
            </select>
          </label>
          <label className="field">Language<input className="input" value={f.language} onChange={(e) => set("language", e.target.value)} placeholder="Luganda, English…" /></label>
        </div>
        <div className="pair">
          <label className="field">Year<input className="input" type="number" inputMode="numeric" value={f.year ?? ""} onChange={(e) => set("year", e.target.value ? Number(e.target.value) : null)} /></label>
          <label className="field">Length (minutes)<input className="input" type="number" inputMode="numeric" value={f.duration_min ?? ""} onChange={(e) => set("duration_min", e.target.value ? Number(e.target.value) : null)} /></label>
        </div>
        <Switch checked={f.is_ugandan} onChange={(v) => set("is_ugandan", v)} label="Ugandan movie" />
        <Switch checked={f.translated} onChange={(v) => set("translated", v)} label="Translated by a VJ" />
        {f.translated && <label className="field">VJ name<input className="input" value={f.vj_name ?? ""} onChange={(e) => set("vj_name", e.target.value)} placeholder="e.g. VJ Junior" /></label>}

        <ImagePick label="Poster" hint="Tall image, about 2:3" value={f.poster_url ?? ""} onChange={(v) => set("poster_url", v)} />
        <ImagePick label="Banner" hint="Wide image for the top of Home, about 16:9 (optional)" value={f.backdrop_url ?? ""} onChange={(v) => set("backdrop_url", v)} />

        <div className="field">
          Video <small>Upload the film to Cloudflare Stream, or paste a link (.m3u8, .mp4 or YouTube)</small>
          {f.stream_uid ? (
            <div className={s.videoBox}>
              <img src={streamUrls(f.stream_uid).thumbnail} alt="" />
              <div><strong>Uploaded to Cloudflare Stream</strong><span>It can take a few minutes to be ready to play.</span></div>
              <button type="button" className="btn ghost sm" onClick={() => set("stream_uid", null)}>Remove</button>
            </div>
          ) : progress !== null ? (
            <div style={{ display: "grid", gap: 6 }}>
              <div className="progress"><i style={{ width: `${Math.round(progress * 100)}%` }} /></div>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <span className="muted">Uploading {Math.round(progress * 100)}%. Keep this page open.</span>
                <button type="button" className="btn ghost sm" onClick={() => cancelRef.current?.()}>Cancel</button>
              </div>
            </div>
          ) : (
            <div style={{ display: "grid", gap: 6 }}>
              <button type="button" className="btn secondary" onClick={() => fileRef.current?.click()}><Upload size={16} /> Upload video file</button>
              <input className="input" placeholder="…or paste a video link" value={f.video_url ?? ""} onChange={(e) => set("video_url", e.target.value)} />
            </div>
          )}
          <input ref={fileRef} type="file" accept="video/*" hidden onChange={(e) => { const file = e.target.files?.[0]; e.target.value = ""; if (file) pickVideo(file); }} />
        </div>

        <Switch checked={f.featured} onChange={(v) => set("featured", v)} label="Feature at the top of Home" />
        <Switch checked={f.hidden} onChange={(v) => set("hidden", v)} label="Hide from viewers" />
        {err && <p className="err">{err}</p>}
        <div className="actions" style={{ justifyContent: "space-between" }}>
          {f.id ? (
            confirmDel ? (
              <button type="button" className="btn danger sm" disabled={busy} onClick={remove}>Yes, delete</button>
            ) : (
              <button type="button" className="btn ghost sm" onClick={() => setConfirmDel(true)}><Trash2 size={16} /> Delete</button>
            )
          ) : <span />}
          <div style={{ display: "flex", gap: 8 }}>
            <button type="button" className="btn outline" onClick={onDone} disabled={progress !== null}>Cancel</button>
            <button type="button" className="btn" onClick={save} disabled={busy || progress !== null}>{busy ? "Saving…" : "Save"}</button>
          </div>
        </div>
      </div>
    </>
  );
}

/* ---------------- Custom channels ---------------- */

type ChannelForm = Omit<CustomChannel, "id"> & { id?: number };
const emptyChannel = (): ChannelForm => ({ name: "", country: "UG", category: "general", logo_url: "", stream_url: "", watch_url: "", website: "", note: "", featured: false, hidden: false });

function CustomChannelsAdmin() {
  const { overrides, directory } = useCatalog();
  const inv = useInvalidate();
  const [form, setForm] = useState<ChannelForm | null>(null);
  const list = overrides.data?.custom ?? [];
  return (
    <section id="channels" className={s.section}>
      <div className={s.head}>
        <h2>Your channels <span className="muted">{list.length}</span></h2>
        <button className="btn sm" onClick={() => setForm(emptyChannel())}><Plus size={16} /> Add channel</button>
      </div>
      <p className="muted" style={{ marginTop: -6 }}>Channels you add yourself. With a stream link they play in the app; without one they show under &ldquo;Watch these on their official channels&rdquo; with your watch link.</p>
      {list.length === 0 ? <div className="empty"><strong>No channels added yet</strong></div> : (
        <ul className={s.list}>
          {list.map((c) => (
            <li key={c.id} className={s.item}>
              <ChannelLogo src={c.logo_url} name={c.name} className={s.chLogo} />
              <div className={s.itemText}>
                <strong>{c.name}</strong>
                <span>{c.stream_url ? "Plays in the app" : c.watch_url ? "Watch elsewhere link" : "No link yet"}{c.note ? ` · ${c.note}` : ""}</span>
                <span className={s.badges}>
                  {c.featured && <b className={s.badge}>Featured</b>}
                  {c.hidden && <b className={`${s.badge} ${s.muted}`}>Hidden</b>}
                </span>
              </div>
              <button className="btn outline icon sm" onClick={() => setForm({ ...c, logo_url: c.logo_url ?? "", stream_url: c.stream_url ?? "", watch_url: c.watch_url ?? "", website: c.website ?? "", note: c.note ?? "" })} aria-label={`Edit ${c.name}`}><Pencil size={16} /></button>
            </li>
          ))}
        </ul>
      )}
      <Modal open={!!form} onClose={() => setForm(null)} label="Channel">
        {form && <ChannelEditor initial={form} categories={directory.data?.categories ?? []} countries={directory.data?.countries ?? []} onDone={() => { setForm(null); inv.overrides(); }} />}
      </Modal>
    </section>
  );
}

function ChannelEditor({ initial, categories, countries, onDone }: { initial: ChannelForm; categories: { id: string; name: string }[]; countries: { code: string; name: string; flag: string }[]; onDone: () => void }) {
  const [f, setF] = useState(initial);
  const set = <K extends keyof ChannelForm>(k: K, v: ChannelForm[K]) => setF((p) => ({ ...p, [k]: v }));
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [confirmDel, setConfirmDel] = useState(false);
  const blank = (v: string | null) => v?.trim() || null;

  const save = async () => {
    if (!f.name.trim()) return setErr("Give the channel a name.");
    const stream = blank(f.stream_url);
    if (stream && !/^https:\/\//i.test(stream)) return setErr("Stream links must start with https://");
    setBusy(true); setErr(null);
    const { id, ...rest } = f;
    const row = { ...rest, name: f.name.trim(), logo_url: blank(f.logo_url), stream_url: stream, watch_url: blank(f.watch_url), website: blank(f.website), note: blank(f.note) };
    const sb = supabase();
    const r = id ? await sb.from("custom_channels").update(row).eq("id", id) : await sb.from("custom_channels").insert(row);
    setBusy(false);
    if (r.error) setErr(r.error.message);
    else onDone();
  };
  const remove = async () => {
    setBusy(true);
    const r = await supabase().from("custom_channels").delete().eq("id", f.id!);
    setBusy(false);
    if (r.error) setErr(r.error.message);
    else onDone();
  };

  return (
    <>
      <h2>{f.id ? "Edit channel" : "Add a channel"}</h2>
      <div className="form">
        <label className="field">Name<input className="input" value={f.name} onChange={(e) => set("name", e.target.value)} /></label>
        <div className="pair">
          <label className="field">Country
            <select className="select" value={f.country} onChange={(e) => set("country", e.target.value)}>
              {!countries.some((c) => c.code === "UG") && <option value="UG">🇺🇬 Uganda</option>}
              {countries.map((c) => <option key={c.code} value={c.code}>{c.flag} {c.name}</option>)}
            </select>
          </label>
          <label className="field">Category
            <select className="select" value={f.category} onChange={(e) => set("category", e.target.value)}>
              {!categories.some((c) => c.id === "general") && <option value="general">General</option>}
              {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </label>
        </div>
        <label className="field">Stream link <small>HLS (.m3u8) link you have permission to show. Leave empty if there isn&apos;t one.</small><input className="input" value={f.stream_url ?? ""} onChange={(e) => set("stream_url", e.target.value)} placeholder="https://…/index.m3u8" /></label>
        <label className="field">Watch elsewhere link <small>Shown when there&apos;s no stream, e.g. their YouTube live page</small><input className="input" value={f.watch_url ?? ""} onChange={(e) => set("watch_url", e.target.value)} /></label>
        <ImagePick label="Logo" hint="Square works best" value={f.logo_url ?? ""} onChange={(v) => set("logo_url", v)} />
        <div className="pair">
          <label className="field">Website<input className="input" value={f.website ?? ""} onChange={(e) => set("website", e.target.value)} /></label>
          <label className="field">Note<input className="input" value={f.note ?? ""} onChange={(e) => set("note", e.target.value)} placeholder="e.g. Pay TV on DStv" /></label>
        </div>
        <Switch checked={f.featured} onChange={(v) => set("featured", v)} label="Featured" />
        <Switch checked={f.hidden} onChange={(v) => set("hidden", v)} label="Hidden" />
        {err && <p className="err">{err}</p>}
        <div className="actions" style={{ justifyContent: "space-between" }}>
          {f.id ? (confirmDel ? <button className="btn danger sm" disabled={busy} onClick={remove}>Yes, delete</button> : <button className="btn ghost sm" onClick={() => setConfirmDel(true)}><Trash2 size={16} /> Delete</button>) : <span />}
          <div style={{ display: "flex", gap: 8 }}>
            <button className="btn outline" onClick={onDone}>Cancel</button>
            <button className="btn" onClick={save} disabled={busy}>{busy ? "Saving…" : "Save"}</button>
          </div>
        </div>
      </div>
    </>
  );
}

/* ---------------- Directory: feature / hide ---------------- */

function DirectoryAdmin() {
  const { merged, directory } = useCatalog();
  const inv = useInvalidate();
  const [q, setQ] = useState("");
  const [onlyChanged, setOnlyChanged] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const countryBy = useMemo(() => new Map((directory.data?.countries ?? []).map((c) => [c.code, c])), [directory.data]);

  const list = useMemo(() => {
    if (!merged) return [];
    const term = q.trim().toLowerCase();
    let l = merged.all.filter((c) => !c.custom);
    if (onlyChanged) l = l.filter((c) => c.featured || c.hidden);
    else if (term) l = l.filter((c) => c.name.toLowerCase().includes(term));
    else l = l.filter((c) => c.country === "UG" || c.featured || c.hidden);
    return l.slice(0, 80);
  }, [merged, q, onlyChanged]);

  const setFlag = async (c: CatalogChannel, key: "featured" | "hidden", v: boolean) => {
    setErr(null);
    const next = { featured: c.featured, hidden: c.hidden, [key]: v };
    const sb = supabase();
    const r = !next.featured && !next.hidden
      ? await sb.from("channel_settings").delete().eq("channel_id", c.id)
      : await sb.from("channel_settings").upsert({ channel_id: c.id, ...next });
    if (r.error) setErr(r.error.message);
    inv.overrides();
  };

  return (
    <section id="directory" className={s.section}>
      <div className={s.head}><h2>Feature or hide channels</h2></div>
      <p className="muted" style={{ marginTop: -6 }}>Featured channels go first on Live TV and on Home. Hidden ones disappear for everyone. Shows Ugandan channels until you search.</p>
      <div style={{ display: "flex", gap: 12, flexWrap: "wrap", alignItems: "center", marginBottom: 12 }}>
        <label className="search" style={{ flex: 1, minWidth: 220, maxWidth: 420 }}>
          <Search size={18} aria-hidden />
          <input className="input" type="search" placeholder="Search all channels" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search all channels" />
        </label>
        <Switch checked={onlyChanged} onChange={setOnlyChanged} label="Only featured or hidden" />
      </div>
      {err && <p className="err">{err}</p>}
      {directory.isLoading ? <div className="skel" style={{ height: 200 }} /> : list.length === 0 ? <div className="empty"><strong>No channels match</strong></div> : (
        <ul className={s.list}>
          {list.map((c) => (
            <li key={c.id} className={s.item}>
              <ChannelLogo src={c.logo} name={c.name} className={s.chLogo} />
              <div className={s.itemText}>
                <strong>{c.name}</strong>
                <span>{countryBy.get(c.country)?.flag} {countryBy.get(c.country)?.name ?? c.country}</span>
              </div>
              <div className={s.toggles}>
                <Switch checked={c.featured} onChange={(v) => setFlag(c, "featured", v)} label="Featured" />
                <Switch checked={c.hidden} onChange={(v) => setFlag(c, "hidden", v)} label="Hidden" />
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/* ---------------- TMDB auto-fill ---------------- */

type TmdbMovie = { tmdb_id: number; title: string; year: number | null; description: string | null; poster_url: string | null; backdrop_url: string | null; genre: string; duration_min: number | null };

/** Looks the title up on TMDB and fills poster, banner, description, year, genre and length. */
function TmdbFill({ title, onPick }: { title: string; onPick: (d: TmdbMovie) => void }) {
  const [results, setResults] = useState<TmdbMovie[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const call = async (qs: string) => {
    const { data } = await supabase().auth.getSession();
    const r = await fetch(`/api/tmdb?${qs}`, { headers: { Authorization: `Bearer ${data.session?.access_token ?? ""}` } });
    const j = await r.json();
    if (!r.ok) throw new Error(j.error ?? "Lookup failed");
    return j;
  };
  const find = async () => {
    if (!title.trim()) return setErr("Type the movie's original English title first.");
    setBusy(true); setErr(null); setResults(null);
    try {
      const j = await call(`q=${encodeURIComponent(title.trim())}`);
      setResults(j.results);
      if (!j.results.length) setErr("No match on TMDB. Try the original English title.");
    } catch (x) { setErr((x as Error).message); } finally { setBusy(false); }
  };
  const pick = async (m: TmdbMovie) => {
    setBusy(true); setErr(null);
    try { onPick(await call(`id=${m.tmdb_id}`)); } catch { onPick(m); } finally { setBusy(false); setResults(null); }
  };

  return (
    <div className="field">
      <button type="button" className="btn secondary sm" style={{ justifySelf: "start" }} disabled={busy} onClick={find}>
        <Search size={14} /> {busy ? "Looking up…" : "Find poster and details (TMDB)"}
      </button>
      {err && <p className="err">{err}</p>}
      {results && results.length > 0 && (
        <ul style={{ listStyle: "none", padding: 0, margin: 0, display: "grid", gap: 6, maxHeight: 280, overflowY: "auto" }}>
          {results.map((m) => (
            <li key={m.tmdb_id}>
              <button type="button" onClick={() => pick(m)} className="card" style={{ display: "flex", gap: 10, alignItems: "center", width: "100%", padding: 8, textAlign: "left", cursor: "pointer", color: "inherit" }}>
                {m.poster_url ? <img src={m.poster_url.replace("/w500/", "/w92/")} alt="" width={40} height={60} style={{ objectFit: "cover", borderRadius: 6 }} /> : <span style={{ width: 40, height: 60 }} />}
                <span><strong>{m.title}</strong><br /><small className="muted">{m.year ?? "Year unknown"}</small></span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

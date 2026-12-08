"use client";

import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase, supabaseConfigured } from "./supabase";
import { useAuth } from "./auth";
import type { CatalogChannel, ChannelSetting, CustomChannel, Directory, Movie } from "./types";

export const KEYS = {
  directory: ["directory"] as const,
  overrides: ["overrides"] as const,
  favourites: (uid: string) => ["favourites", uid] as const,
  movies: ["movies"] as const,
};

export function useDirectory() {
  return useQuery({
    queryKey: KEYS.directory,
    queryFn: async (): Promise<Directory> => {
      const r = await fetch("/api/channels");
      const j = await r.json();
      if (!r.ok) throw new Error(j.error ?? "Could not load channels");
      return j;
    },
    staleTime: 60 * 60 * 1000,
  });
}

export function useOverrides() {
  const { isAdmin } = useAuth();
  return useQuery({
    queryKey: [...KEYS.overrides, isAdmin],
    enabled: supabaseConfigured(),
    queryFn: async () => {
      const sb = supabase();
      const [s, c] = await Promise.all([
        sb.from("channel_settings").select("channel_id,hidden,featured"),
        sb.from("custom_channels").select("*").order("name"),
      ]);
      if (s.error) throw s.error;
      if (c.error) throw c.error;
      return { settings: s.data as ChannelSetting[], custom: c.data as CustomChannel[] };
    },
    staleTime: 60_000,
  });
}

export function customToChannel(c: CustomChannel): CatalogChannel {
  return {
    id: `custom-${c.id}`,
    name: c.name,
    country: c.country,
    categories: [c.category],
    logo: c.logo_url,
    website: c.website,
    streams: c.stream_url ? [{ url: c.stream_url, quality: null, labels: [] }] : [],
    featured: c.featured,
    hidden: c.hidden,
    custom: c,
  };
}

/** Directory merged with the admin's settings and own channels. */
export function useCatalog() {
  const directory = useDirectory();
  const overrides = useOverrides();
  const merged = useMemo(() => {
    if (!directory.data) return null;
    const setBy = new Map((overrides.data?.settings ?? []).map((s) => [s.channel_id, s]));
    const dir: CatalogChannel[] = directory.data.channels.map((c) => ({
      ...c,
      featured: setBy.get(c.id)?.featured ?? false,
      hidden: setBy.get(c.id)?.hidden ?? false,
    }));
    const custom = (overrides.data?.custom ?? []).map(customToChannel);
    const all = [...custom.filter((c) => c.streams.length > 0), ...dir].sort((a, b) => a.name.localeCompare(b.name));
    return {
      all,
      visible: all.filter((c) => !c.hidden),
      watchElsewhere: custom.filter((c) => c.streams.length === 0 && !c.hidden),
    };
  }, [directory.data, overrides.data]);
  return { directory, overrides, merged };
}

const LOCAL_FAVS = "hmtv.favs";
function readLocal(): string[] {
  try {
    return JSON.parse(localStorage.getItem(LOCAL_FAVS) ?? "[]");
  } catch {
    return [];
  }
}
function writeLocal(v: string[]) {
  try {
    localStorage.setItem(LOCAL_FAVS, JSON.stringify(v));
  } catch {}
}

/** Favourites: in the account when signed in, on this device otherwise. */
export function useFavourites() {
  const { session } = useAuth();
  const uid = session?.user.id;
  const qc = useQueryClient();
  const [local, setLocal] = useState<string[]>([]);
  useEffect(() => setLocal(readLocal()), []);

  const server = useQuery({
    queryKey: KEYS.favourites(uid ?? "none"),
    enabled: !!uid,
    queryFn: async () => {
      const { data, error } = await supabase().from("favourites").select("channel_id").order("created_at", { ascending: false });
      if (error) throw error;
      return data.map((r) => r.channel_id as string);
    },
  });

  // Move favourites saved on this device into the account the first time someone signs in.
  useEffect(() => {
    if (!uid) return;
    const pending = readLocal();
    if (!pending.length) return;
    supabase()
      .from("favourites")
      .upsert(pending.map((channel_id) => ({ user_id: uid, channel_id })), { onConflict: "user_id,channel_id" })
      .then(() => {
        writeLocal([]);
        setLocal([]);
        qc.invalidateQueries({ queryKey: KEYS.favourites(uid) });
      });
  }, [uid, qc]);

  const toggle = useMutation({
    mutationFn: async ({ id, on }: { id: string; on: boolean }) => {
      if (!uid) return;
      const sb = supabase();
      const r = on
        ? await sb.from("favourites").upsert({ user_id: uid, channel_id: id })
        : await sb.from("favourites").delete().eq("user_id", uid).eq("channel_id", id);
      if (r.error) throw r.error;
    },
    onMutate: ({ id, on }) => {
      if (!uid) return;
      qc.setQueryData<string[]>(KEYS.favourites(uid), (prev = []) => (on ? [id, ...prev] : prev.filter((x) => x !== id)));
    },
    onSettled: () => uid && qc.invalidateQueries({ queryKey: KEYS.favourites(uid) }),
  });

  const ids = uid ? server.data ?? [] : local;
  const toggleFav = (id: string) => {
    const on = !ids.includes(id);
    if (uid) toggle.mutate({ id, on });
    else {
      const next = on ? [id, ...local] : local.filter((x) => x !== id);
      setLocal(next);
      writeLocal(next);
    }
  };
  return { ids, toggleFav };
}

export function useMovies() {
  const { isAdmin } = useAuth();
  return useQuery({
    queryKey: [...KEYS.movies, isAdmin],
    enabled: supabaseConfigured(),
    queryFn: async () => {
      const { data, error } = await supabase().from("movies").select("*").order("created_at", { ascending: false });
      if (error) throw error;
      return data as Movie[];
    },
    staleTime: 60_000,
  });
}

export function useInvalidate() {
  const qc = useQueryClient();
  return {
    overrides: () => qc.invalidateQueries({ queryKey: KEYS.overrides }),
    movies: () => qc.invalidateQueries({ queryKey: KEYS.movies }),
  };
}

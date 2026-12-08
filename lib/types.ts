export type Stream = { url: string; quality: string | null; labels: string[] };

export type Channel = {
  id: string;
  name: string;
  country: string;
  categories: string[];
  logo: string | null;
  website: string | null;
  streams: Stream[];
};

export type OfflineChannel = { id: string; name: string; logo: string | null; website: string | null };

export type Directory = {
  countries: { code: string; name: string; flag: string; count: number }[];
  categories: { id: string; name: string }[];
  channels: Channel[];
  ugandaOffline: OfflineChannel[];
  updatedAt: string;
};

export type ChannelSetting = { channel_id: string; hidden: boolean; featured: boolean };

export type CustomChannel = {
  id: number;
  name: string;
  country: string;
  category: string;
  logo_url: string | null;
  stream_url: string | null;
  watch_url: string | null;
  website: string | null;
  note: string | null;
  featured: boolean;
  hidden: boolean;
};

export type CatalogChannel = Channel & { featured: boolean; hidden: boolean; custom?: CustomChannel };

export type Movie = {
  id: number;
  title: string;
  description: string | null;
  year: number | null;
  duration_min: number | null;
  genre: string;
  language: string;
  is_ugandan: boolean;
  translated: boolean;
  vj_name: string | null;
  poster_url: string | null;
  backdrop_url: string | null;
  video_url: string | null;
  stream_uid: string | null;
  featured: boolean;
  hidden: boolean;
  created_at: string;
};

export type Profile = { id: string; email: string; display_name: string; role: "user" | "admin" };

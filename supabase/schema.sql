-- H.M TV database. Paste this whole file into Supabase > SQL Editor > New query, then press Run.
-- Safe to run once on a new project.

-- ---------- Profiles (one per account) ----------
create type public.user_role as enum ('user', 'admin');

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  display_name text not null default '',
  role public.user_role not null default 'user',
  created_at timestamptz not null default now()
);

-- Create a profile automatically when someone signs up.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email, display_name)
  values (new.id, new.email, coalesce(new.raw_user_meta_data->>'display_name', split_part(new.email, '@', 1)));
  return new;
end $$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin');
$$;

-- ---------- Favourites ----------
create table public.favourites (
  user_id uuid not null references auth.users(id) on delete cascade,
  channel_id text not null,
  created_at timestamptz not null default now(),
  primary key (user_id, channel_id)
);

-- ---------- Admin settings for directory channels ----------
create table public.channel_settings (
  channel_id text primary key,
  hidden boolean not null default false,
  featured boolean not null default false,
  updated_at timestamptz not null default now()
);

-- ---------- Channels the admin adds by hand ----------
create table public.custom_channels (
  id bigint generated always as identity primary key,
  name text not null,
  country text not null default 'UG',
  category text not null default 'general',
  logo_url text,
  stream_url text,
  watch_url text,
  website text,
  note text,
  featured boolean not null default false,
  hidden boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------- Movies ----------
create table public.movies (
  id bigint generated always as identity primary key,
  title text not null,
  description text,
  year int,
  duration_min int,
  genre text not null default 'drama',
  language text not null default 'English',
  is_ugandan boolean not null default false,
  translated boolean not null default false,
  vj_name text,
  poster_url text,
  backdrop_url text,
  video_url text,
  stream_uid text,
  featured boolean not null default false,
  hidden boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index movies_created_idx on public.movies (created_at desc);

-- ---------- Security rules (Row Level Security) ----------
alter table public.profiles enable row level security;
alter table public.favourites enable row level security;
alter table public.channel_settings enable row level security;
alter table public.custom_channels enable row level security;
alter table public.movies enable row level security;

create policy "read own profile" on public.profiles for select using (id = auth.uid() or public.is_admin());
create policy "update own name" on public.profiles for update using (id = auth.uid()) with check (id = auth.uid() and role = (select role from public.profiles where id = auth.uid()));

create policy "own favourites" on public.favourites for all using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy "anyone reads settings" on public.channel_settings for select using (true);
create policy "admin writes settings" on public.channel_settings for all using (public.is_admin()) with check (public.is_admin());

create policy "anyone reads channels" on public.custom_channels for select using (not hidden or public.is_admin());
create policy "admin writes channels" on public.custom_channels for all using (public.is_admin()) with check (public.is_admin());

create policy "anyone reads movies" on public.movies for select using (not hidden or public.is_admin());
create policy "admin writes movies" on public.movies for all using (public.is_admin()) with check (public.is_admin());

-- ---------- Poster and banner images ----------
insert into storage.buckets (id, name, public) values ('images', 'images', true)
on conflict (id) do nothing;

create policy "anyone views images" on storage.objects for select using (bucket_id = 'images');
create policy "admin uploads images" on storage.objects for insert with check (bucket_id = 'images' and public.is_admin());
create policy "admin changes images" on storage.objects for update using (bucket_id = 'images' and public.is_admin());
create policy "admin deletes images" on storage.objects for delete using (bucket_id = 'images' and public.is_admin());

-- ---------- Starting channels (big stations without a free stream) ----------
insert into public.custom_channels (name, country, category, watch_url, note) values
('NTV Uganda','UG','news','https://www.youtube.com/results?search_query=NTV+Uganda+live&sp=EgJAAQ%253D%253D','Live on its official YouTube channel. Needs a licence to stream in the app.'),
('NBS TV','UG','news','https://www.youtube.com/results?search_query=NBS+TV+Uganda+live&sp=EgJAAQ%253D%253D','Live on its official YouTube channel. Needs a licence to stream in the app.'),
('UBC TV','UG','general','https://www.youtube.com/results?search_query=UBC+TV+Uganda+live&sp=EgJAAQ%253D%253D','National broadcaster, live on YouTube. Needs a licence to stream in the app.'),
('Sanyuka TV','UG','entertainment','https://www.youtube.com/results?search_query=Sanyuka+TV+live&sp=EgJAAQ%253D%253D','Live on YouTube (Vision Group). Needs a licence to stream in the app.'),
('Urban TV','UG','entertainment','https://www.youtube.com/results?search_query=Urban+TV+Uganda+live&sp=EgJAAQ%253D%253D','Live on YouTube (Vision Group). Needs a licence to stream in the app.'),
('Pearl Magic','UG','entertainment','https://www.dstv.com/','Pay TV only on DStv and GOtv.');

-- Personal Spotify playlist shortcuts for StudyLab accounts.
-- Music/audio is never stored in Supabase. Only public playlist metadata is saved.

create table if not exists public.studylab_spotify_playlists (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  spotify_playlist_id text not null
    check (spotify_playlist_id ~ '^[A-Za-z0-9]{10,64}$'),
  spotify_url text not null
    check (spotify_url ~ '^https://open\.spotify\.com/playlist/[A-Za-z0-9]{10,64}$'),
  playlist_name text not null
    check (char_length(btrim(playlist_name)) between 1 and 200),
  thumbnail_url text not null default ''
    check (char_length(thumbnail_url) <= 500),
  created_at timestamptz not null default now(),
  constraint studylab_spotify_playlists_user_playlist_unique
    unique (user_id, spotify_playlist_id)
);

create index if not exists studylab_spotify_playlists_user_created_idx
  on public.studylab_spotify_playlists (user_id, created_at);

alter table public.studylab_spotify_playlists enable row level security;

revoke all on table public.studylab_spotify_playlists from anon, authenticated;
grant select, insert, delete on table public.studylab_spotify_playlists to authenticated;

create policy "Students read their own Spotify playlists"
  on public.studylab_spotify_playlists
  for select to authenticated
  using (
    user_id = (select auth.uid())
    and (select (auth.jwt() ->> 'is_anonymous')::boolean) is false
  );

create policy "Students add their own Spotify playlists"
  on public.studylab_spotify_playlists
  for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and (select (auth.jwt() ->> 'is_anonymous')::boolean) is false
  );

create policy "Students remove their own Spotify playlists"
  on public.studylab_spotify_playlists
  for delete to authenticated
  using (
    user_id = (select auth.uid())
    and (select (auth.jwt() ->> 'is_anonymous')::boolean) is false
  );

-- Enforce the ten-playlist limit in the database, including concurrent inserts.
create or replace function public.studylab_enforce_spotify_playlist_limit()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  existing_count integer;
begin
  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(new.user_id::text, 0)
  );

  if exists (
    select 1
    from public.studylab_spotify_playlists p
    where p.user_id = new.user_id
      and p.spotify_playlist_id = new.spotify_playlist_id
  ) then
    return new;
  end if;

  select count(*) into existing_count
  from public.studylab_spotify_playlists p
  where p.user_id = new.user_id;

  if existing_count >= 10 then
    raise exception 'A StudyLab account can save at most 10 Spotify playlists.'
      using errcode = '23514';
  end if;

  return new;
end;
$$;

revoke all on function public.studylab_enforce_spotify_playlist_limit() from public, anon, authenticated;

drop trigger if exists studylab_spotify_playlist_limit on public.studylab_spotify_playlists;
create trigger studylab_spotify_playlist_limit
  before insert on public.studylab_spotify_playlists
  for each row execute function public.studylab_enforce_spotify_playlist_limit();

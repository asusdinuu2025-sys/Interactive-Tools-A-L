-- Study Music: admin-managed audio library with public playback for published tracks only.
begin;

create table if not exists public.studylab_music_tracks (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(btrim(title)) between 1 and 100),
  artist text not null default '' check (char_length(artist) <= 100),
  storage_path text not null unique check (
    storage_path ~ '^tracks/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}[.](mp3|m4a|aac|ogg|wav|flac)$'
  ),
  is_published boolean not null default true,
  sort_order integer not null default 0 check (sort_order between 0 and 10000),
  created_by uuid references auth.users(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now()
);

create index if not exists studylab_music_tracks_public_order_idx
  on public.studylab_music_tracks (is_published, sort_order, created_at desc);

alter table public.studylab_music_tracks enable row level security;
revoke all on public.studylab_music_tracks from public, anon, authenticated;
grant select on public.studylab_music_tracks to anon, authenticated;
grant insert, update, delete on public.studylab_music_tracks to authenticated;

drop policy if exists "StudyLab music published and admin read" on public.studylab_music_tracks;
create policy "StudyLab music published and admin read"
on public.studylab_music_tracks for select to anon, authenticated
using (
  case
    when auth.uid() is null then is_published
    else is_published or (select public.studylab_social_is_admin())
  end
 );

drop policy if exists "StudyLab music admin insert" on public.studylab_music_tracks;
create policy "StudyLab music admin insert"
on public.studylab_music_tracks for insert to authenticated
with check ((select public.studylab_social_is_admin()));

drop policy if exists "StudyLab music admin update" on public.studylab_music_tracks;
create policy "StudyLab music admin update"
on public.studylab_music_tracks for update to authenticated
using ((select public.studylab_social_is_admin()))
with check ((select public.studylab_social_is_admin()));

drop policy if exists "StudyLab music admin delete" on public.studylab_music_tracks;
create policy "StudyLab music admin delete"
on public.studylab_music_tracks for delete to authenticated
using ((select public.studylab_social_is_admin()));

-- Dedicated private bucket: only audio formats, with a per-track 25 MiB ceiling.
-- Signed playback URLs are available only for published metadata rows; uploads and deletes remain admin-only.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'studylab-study-music',
  'studylab-study-music',
  false,
  26214400,
  array['audio/mpeg','audio/mp4','audio/aac','audio/ogg','audio/wav','audio/flac']
)
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "StudyLab music admin upload" on storage.objects;
create policy "StudyLab music admin upload"
on storage.objects for insert to authenticated
with check (
  bucket_id = 'studylab-study-music'
  and (select public.studylab_social_is_admin())
  and name ~ '^tracks/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}[.](mp3|m4a|aac|ogg|wav|flac)$'
);

drop policy if exists "StudyLab music admin list" on storage.objects;
drop policy if exists "StudyLab music published playback or admin" on storage.objects;
create policy "StudyLab music published playback or admin"
on storage.objects for select to anon, authenticated
using (
  bucket_id = 'studylab-study-music'
  and case
    when auth.uid() is null then exists (
      select 1
      from public.studylab_music_tracks as tracks
      where tracks.storage_path = name
        and tracks.is_published
    )
    else exists (
      select 1
      from public.studylab_music_tracks as tracks
      where tracks.storage_path = name
        and tracks.is_published
    ) or (select public.studylab_social_is_admin())
  end
 );

drop policy if exists "StudyLab music admin delete" on storage.objects;
create policy "StudyLab music admin delete"
on storage.objects for delete to authenticated
using (
  bucket_id = 'studylab-study-music'
  and (select public.studylab_social_is_admin())
);

comment on table public.studylab_music_tracks is
  'StudyLab audio library. Anonymous and student reads are limited to published tracks; all writes require StudyLab administrator membership.';

notify pgrst, 'reload schema';
commit;

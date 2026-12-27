-- Use a character class for literal dots so the URL check is independent
-- of PostgreSQL string-literal and regular-expression backslash handling.
alter table public.studylab_spotify_playlists
  drop constraint if exists studylab_spotify_playlists_spotify_url_check;

alter table public.studylab_spotify_playlists
  add constraint studylab_spotify_playlists_spotify_url_check
  check (
    spotify_url ~ '^https://open[.]spotify[.]com/playlist/[A-Za-z0-9]{10,64}$'
  );

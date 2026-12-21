-- Supports multiple photos AND videos per logged activity, signup, and
-- saved opportunity, by adding a `media` jsonb array of {url, type}
-- objects to each. The old single `photo_url` column is left in place
-- (the app falls back to it at read time for any row where `media` is
-- still empty), so no backfill is required. Safe to run more than once.

alter table logged_activities add column if not exists media jsonb not null default '[]'::jsonb;
alter table signups add column if not exists media jsonb not null default '[]'::jsonb;
alter table saved_opportunities add column if not exists media jsonb not null default '[]'::jsonb;

-- New bucket for multi-photo/video uploads (public, like the existing
-- activity-photos bucket -- these are feed photos meant to be viewed by
-- anyone, not private files). Videos run bigger than the old 5MB photo
-- cap, so this bucket allows larger files; the original activity-photos
-- bucket (and the URLs already pointing at it) is left untouched.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'activity-media',
  'activity-media',
  true,
  52428800, -- 50MB
  array['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'video/mp4', 'video/quicktime', 'video/webm']
)
on conflict (id) do nothing;

drop policy if exists "Activity media is publicly accessible" on storage.objects;
create policy "Activity media is publicly accessible"
  on storage.objects for select
  using (bucket_id = 'activity-media');

drop policy if exists "Users can upload their own activity media" on storage.objects;
create policy "Users can upload their own activity media"
  on storage.objects for insert
  with check (
    bucket_id = 'activity-media'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "Users can delete their own activity media" on storage.objects;
create policy "Users can delete their own activity media"
  on storage.objects for delete
  using (
    bucket_id = 'activity-media'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

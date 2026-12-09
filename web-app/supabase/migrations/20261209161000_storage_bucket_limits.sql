-- Both storage buckets had no file_size_limit or allowed_mime_types at
-- all — any signed-in user could repeatedly upload arbitrarily large
-- files (storage-cost/DoS lever). allowed_mime_types here is an
-- additional, Storage-API-level gate on top of the RLS mimetype denylist
-- added in 20261208090000 — stricter (an allowlist, not a denylist) and
-- enforced before the file even reaches Postgres.
update storage.buckets
set
  file_size_limit = 5242880, -- 5 MB
  allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp', 'image/gif']
where id = 'avatars';

update storage.buckets
set
  file_size_limit = 104857600, -- 100 MB — project-media also holds short demo videos
  allowed_mime_types = array[
    'image/jpeg', 'image/png', 'image/webp', 'image/gif',
    'video/mp4', 'video/webm',
    'application/pdf'
  ]
where id = 'project-media';

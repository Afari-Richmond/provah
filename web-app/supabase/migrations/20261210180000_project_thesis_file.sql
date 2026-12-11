-- Not every student has the know-how to host their write-up somewhere and
-- paste a link (thesis_url) — let them upload the PDF directly instead,
-- same project-media bucket already used for thumbnails/documents, which
-- already allows application/pdf (see 20261209161000_storage_bucket_limits).
alter table public.projects add column thesis_file_url text;

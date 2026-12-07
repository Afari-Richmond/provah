-- Feed comments were text-only; let a comment carry a photo too, same as a
-- top-level post already can (posts.image_url).
alter table public.post_comments add column image_url text;

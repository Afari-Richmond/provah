-- Marks accounts seeded as realistic-looking launch content (not real
-- signups) so they can be found and removed later without having to
-- reconstruct which rows were seeded from naming conventions after the
-- fact. Deliberately not exposed in any public-facing query/component —
-- internal bookkeeping only.
alter table public.profiles add column is_demo boolean not null default false;

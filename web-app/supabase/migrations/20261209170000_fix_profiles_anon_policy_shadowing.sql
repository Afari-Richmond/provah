-- The anon-visibility policy on profiles (20261208090000) had a classic
-- correlated-subquery shadowing bug: `p.student_id = id` inside `exists
-- (select 1 from public.projects p where ...)` resolves the unqualified
-- `id` to the subquery's own `projects p` table (since it has an `id`
-- column too), not to the outer `profiles.id` the policy is meant to
-- check — so it actually evaluated `p.student_id = p.id`, which is never
-- true. Anonymous visitors (anyone not logged in — the public homepage,
-- /showcase, and any shared project link) have therefore been unable to
-- see ANY student's name or avatar since that migration shipped: every
-- profiles join came back null and fell through to the "Unknown" fallback
-- everywhere names are displayed. Explicitly qualifying the outer
-- reference fixes it.
drop policy if exists "profiles are readable by anyone with a published project" on public.profiles;
create policy "profiles are readable by anyone with a published project"
  on public.profiles for select
  to anon
  using (
    exists (select 1 from public.projects p where p.student_id = profiles.id and p.status = 'published')
  );

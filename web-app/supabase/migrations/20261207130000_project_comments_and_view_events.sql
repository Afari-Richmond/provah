-- Project discussion threads (distinct from feed post comments) and a
-- per-view event log so a project's owner can see views over time, not
-- just the running total `projects.views` already tracks.

create table public.project_comments (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  author_id uuid not null references public.profiles (id) on delete cascade,
  body text not null,
  created_at timestamptz not null default now()
);

create index project_comments_project_id_idx on public.project_comments (project_id);

alter table public.project_comments enable row level security;

-- Same visibility rule as the project itself: published, the owner, or an
-- admin — matches "published projects are readable by any signed-in user".
create policy "comments are readable wherever the project is"
  on public.project_comments for select
  to authenticated
  using (
    exists (
      select 1 from public.projects p
      where p.id = project_id
        and (p.status = 'published' or p.student_id = auth.uid() or public.is_admin())
    )
  );

create policy "signed-in users can comment on visible projects"
  on public.project_comments for insert
  to authenticated
  with check (
    author_id = auth.uid()
    and exists (
      select 1 from public.projects p
      where p.id = project_id
        and (p.status = 'published' or p.student_id = auth.uid() or public.is_admin())
    )
  );

create policy "authors and admins can delete comments"
  on public.project_comments for delete
  to authenticated
  using (author_id = auth.uid() or public.is_admin());

create table public.project_view_events (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  created_at timestamptz not null default now()
);

create index project_view_events_project_id_created_at_idx
  on public.project_view_events (project_id, created_at);

alter table public.project_view_events enable row level security;

-- Only the project's own owner (or an admin) needs to read these — nobody
-- else has a legitimate reason to see a project's raw view-event log.
create policy "owners and admins can read their project's view events"
  on public.project_view_events for select
  to authenticated
  using (
    exists (
      select 1 from public.projects p
      where p.id = project_id
        and (p.student_id = auth.uid() or public.is_admin())
    )
  );

-- increment_project_views() already runs security definer and is the only
-- writer here — no insert policy needed since RLS applies to the direct
-- table API, not to security-definer function bodies, but the function
-- itself is recreated below to also log the event.
create or replace function public.increment_project_views(p_project_id uuid)
returns void
language plpgsql
security definer set search_path = public
as $$
begin
  update public.projects set views = views + 1 where id = p_project_id;
  insert into public.project_view_events (project_id) values (p_project_id);
end;
$$;

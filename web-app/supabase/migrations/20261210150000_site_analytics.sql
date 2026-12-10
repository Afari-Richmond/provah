-- Lightweight first-party web analytics: visitor sessions, page views (with
-- duration), and clicks on meaningful elements — across the whole site
-- (marketing pages and the logged-in app). All writes go through the
-- /api/analytics route handler using the service-role client, never
-- directly from the browser, so there's no RLS policy granting anon/
-- authenticated insert access here at all — only admins can read.

create table public.analytics_sessions (
  id uuid primary key,
  first_seen_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  landing_path text not null,
  referrer text
);

create table public.analytics_pageviews (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.analytics_sessions (id) on delete cascade,
  path text not null,
  entered_at timestamptz not null default now(),
  duration_ms integer
);

create index analytics_pageviews_session_entered_idx
  on public.analytics_pageviews (session_id, entered_at);
create index analytics_pageviews_path_idx on public.analytics_pageviews (path);
create index analytics_pageviews_entered_at_idx on public.analytics_pageviews (entered_at);

create table public.analytics_clicks (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.analytics_sessions (id) on delete cascade,
  path text not null,
  label text not null,
  created_at timestamptz not null default now()
);

create index analytics_clicks_path_label_idx on public.analytics_clicks (path, label);
create index analytics_clicks_created_at_idx on public.analytics_clicks (created_at);

alter table public.analytics_sessions enable row level security;
alter table public.analytics_pageviews enable row level security;
alter table public.analytics_clicks enable row level security;

create policy "admins can read sessions"
  on public.analytics_sessions for select
  to authenticated
  using (public.is_admin());

create policy "admins can read pageviews"
  on public.analytics_pageviews for select
  to authenticated
  using (public.is_admin());

create policy "admins can read clicks"
  on public.analytics_clicks for select
  to authenticated
  using (public.is_admin());

-- admin_list_profiles() didn't surface last_seen_at (needed for the new
-- "full insights" detail panel) and had no search param (the users list
-- only ever paginated, with no way to jump straight to a name/email as the
-- list grows). Same drop-then-recreate dance as the pagination migration:
-- Postgres treats a changed argument list as a new overload, not a
-- replacement.
drop function if exists public.admin_list_profiles(int, int);

create or replace function public.admin_list_profiles(
  p_limit int default null,
  p_offset int default 0,
  p_search text default null
)
returns table (
  id uuid,
  role text,
  name text,
  email text,
  verified boolean,
  suspended boolean,
  university text,
  field_of_study text,
  title text,
  company text,
  created_at timestamptz,
  last_seen_at timestamptz
)
language sql
security definer set search_path = public
stable
as $$
  select p.id, p.role, p.name, u.email, p.verified, p.suspended,
         p.university, p.field_of_study, p.title, p.company, p.created_at,
         p.last_seen_at
  from public.profiles p
  join auth.users u on u.id = p.id
  where public.is_admin()
    and (
      p_search is null or p_search = '' or
      p.name ilike '%' || p_search || '%' or
      u.email ilike '%' || p_search || '%'
    )
  order by p.created_at desc
  limit case when p_limit is null then null else p_limit end
  offset p_offset;
$$;

grant execute on function public.admin_list_profiles(int, int, text) to authenticated;

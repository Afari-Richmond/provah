-- awardBadge() was read-then-write from the app (select badges, check
-- locally, update) — two near-simultaneous triggers (e.g. two connections
-- accepted back to back) could both read "badge absent" and both write,
-- one clobbering the other's array. Do the check-and-append as a single
-- atomic statement instead.
create or replace function public.award_badge(p_user_id uuid, p_badge text)
returns void
language sql
security definer set search_path = public
as $$
  update public.profiles
  set badges = array_append(badges, p_badge)
  where id = p_user_id
    and p_badge = any(array['first_project', 'networker', 'super_connector', 'verified_pro', 'early_adopter'])
    and not (badges @> array[p_badge]);
$$;

-- Not granted to anon/authenticated for the same reason as
-- check_rate_limit — this bypasses the app's own business logic for when
-- a badge is earned, so it's only reachable via the service-role client
-- from trusted server code, not directly over the REST RPC endpoint.
revoke all on function public.award_badge(uuid, text) from public, anon, authenticated;

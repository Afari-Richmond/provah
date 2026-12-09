-- The prior security-hardening pass (20261208090000) pinned status,
-- rejection_reason, and views back to their old values for any non-admin
-- update, to stop a student self-publishing or clearing a rejection. It
-- missed the one legitimate self-service status change a student is
-- supposed to make: editing a draft or rejected project and resubmitting
-- it for review. That update silently no-ops (no error — the row's status
-- is just pinned back) rather than visibly failing, so a rejected project
-- can never actually be resubmitted. Carve out exactly that transition.
create or replace function public.pin_project_moderation_fields()
returns trigger
language plpgsql
security definer set search_path = public
as $$
declare
  is_legitimate_resubmission boolean;
begin
  is_legitimate_resubmission :=
    old.student_id = auth.uid()
    and old.status in ('draft', 'rejected')
    and new.status = 'pending_review';

  if not public.is_admin() and not is_legitimate_resubmission then
    new.status := old.status;
    new.rejection_reason := old.rejection_reason;
    new.views := old.views;
  elsif is_legitimate_resubmission then
    -- Resubmitting clears any stale rejection reason from the prior
    -- review, same as updateProject() already intends — views still
    -- isn't something the owner can move themselves.
    new.rejection_reason := null;
    new.views := old.views;
  end if;
  return new;
end;
$$;

-- Admins had no way to know a project was waiting in the review queue short
-- of manually checking the page — add a notification type for submissions
-- and fan it out to every admin whenever a project lands in
-- 'pending_review'. This has to cover three different paths that all end
-- in the same status: a fresh project created directly for review (an
-- INSERT via createProject with submitForReview:true), a saved draft later
-- submitted (an UPDATE via submitProjectForReview), and an edit after
-- rejection that resubmits it (an UPDATE via updateProject) — so this is
-- its own insert+update trigger pair rather than folding into the existing
-- update-only notify_on_project_status_change.
alter table public.notifications drop constraint notifications_type_check;
alter table public.notifications add constraint notifications_type_check
  check (type in (
    'project_approved', 'project_rejected', 'project_submitted', 'new_message',
    'new_interest', 'connection_request', 'connection_accepted'
  ));

create or replace function public.notify_admins_on_project_submission()
returns trigger
language plpgsql
security definer set search_path = public
as $$
declare
  student_name text;
begin
  if new.status = 'pending_review' and (tg_op = 'INSERT' or old.status is distinct from 'pending_review') then
    select name into student_name from public.profiles where id = new.student_id;
    insert into public.notifications (user_id, type, title, description, link)
    select
      id,
      'project_submitted',
      coalesce(student_name, 'A student') || ' submitted a project for review',
      new.title,
      '/admin/review-queue'
    from public.profiles
    where role = 'admin';
  end if;
  return new;
end;
$$;

create trigger on_project_submitted_insert
  after insert on public.projects
  for each row execute procedure public.notify_admins_on_project_submission();

create trigger on_project_submitted_update
  after update on public.projects
  for each row execute procedure public.notify_admins_on_project_submission();

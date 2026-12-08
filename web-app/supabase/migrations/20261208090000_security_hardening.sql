-- Security hardening pass. Several real controls existed only in the
-- Next.js app layer (middleware redirects, server-action checks) with
-- nothing mirroring them in RLS — meaning any of them could be bypassed by
-- a client that talks to the Supabase API directly with its own valid
-- access token instead of going through the app's UI. This migration moves
-- the load-bearing checks down into Postgres itself.

-- ============================================================
-- helpers
-- ============================================================

create or replace function public.is_suspended()
returns boolean
language sql
security definer set search_path = public
stable
as $$
  select coalesce((select suspended from public.profiles where id = auth.uid()), false);
$$;

-- MFA requirement should only bite a user who actually enrolled a verified
-- TOTP factor — everyone else has no second factor to "satisfy", so aal1 is
-- the normal, expected level for them. A session only needs to clear this
-- check once it belongs to an account that enrolled MFA but hasn't
-- completed the aal2 challenge yet.
create or replace function public.mfa_satisfied()
returns boolean
language sql
security definer set search_path = public
stable
as $$
  select case
    when not exists (
      select 1 from auth.mfa_factors
      where user_id = auth.uid() and status = 'verified'
    ) then true
    else coalesce((auth.jwt() ->> 'aal') = 'aal2', false)
  end;
$$;

-- Combined gate for "is this session actually allowed to write anything
-- right now" — suspended accounts and MFA-pending sessions both fail this,
-- regardless of whether the write would otherwise be permitted.
create or replace function public.can_write()
returns boolean
language sql
security definer set search_path = public
stable
as $$
  select not public.is_suspended() and public.mfa_satisfied();
$$;

-- ============================================================
-- projects: close the student-can-self-publish gap and require can_write()
-- ============================================================

drop policy if exists "students can create their own projects" on public.projects;
create policy "students can create their own projects"
  on public.projects for insert
  to authenticated
  with check (
    student_id = auth.uid()
    and public.can_write()
    and exists (select 1 from public.profiles where id = auth.uid() and role = 'student')
  );

-- A non-admin owner can no longer move their own project's status, clear a
-- rejection reason, or inflate their own view count through a direct
-- update — those columns are pinned back to their prior value for anyone
-- who isn't an admin (see trigger below). The RLS policy itself just adds
-- the can_write() gate on top of the existing ownership check.
drop policy if exists "owners can update their own non-published fields, admins can update any" on public.projects;
create policy "owners can update their own non-published fields, admins can update any"
  on public.projects for update
  to authenticated
  using (student_id = auth.uid() or public.is_admin())
  with check ((student_id = auth.uid() and public.can_write()) or public.is_admin());

create or replace function public.pin_project_moderation_fields()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  if not public.is_admin() then
    new.status := old.status;
    new.rejection_reason := old.rejection_reason;
    new.views := old.views;
  end if;
  return new;
end;
$$;

drop trigger if exists pin_project_moderation_fields_trigger on public.projects;
create trigger pin_project_moderation_fields_trigger
  before update on public.projects
  for each row execute procedure public.pin_project_moderation_fields();

drop policy if exists "owners can delete their own draft projects" on public.projects;
create policy "owners can delete their own draft projects"
  on public.projects for delete
  to authenticated
  using (student_id = auth.uid() and status = 'draft' and public.can_write());

drop policy if exists "owners manage their own team members" on public.project_team_members;
create policy "owners manage their own team members"
  on public.project_team_members for all
  to authenticated
  using (
    exists (select 1 from public.projects p where p.id = project_id and (p.student_id = auth.uid() or public.is_admin()))
  )
  with check (
    exists (
      select 1 from public.projects p
      where p.id = project_id
        and ((p.student_id = auth.uid() and public.can_write()) or public.is_admin())
    )
  );

drop policy if exists "owners manage their own documents" on public.project_documents;
create policy "owners manage their own documents"
  on public.project_documents for all
  to authenticated
  using (
    exists (select 1 from public.projects p where p.id = project_id and (p.student_id = auth.uid() or public.is_admin()))
  )
  with check (
    exists (
      select 1 from public.projects p
      where p.id = project_id
        and ((p.student_id = auth.uid() and public.can_write()) or public.is_admin())
    )
  );

-- ============================================================
-- connections
-- ============================================================

drop policy if exists "users can send connection requests" on public.connections;
create policy "users can send connection requests"
  on public.connections for insert
  to authenticated
  with check (requester_id = auth.uid() and public.can_write());

drop policy if exists "recipient can respond, requester can cancel" on public.connections;
create policy "recipient can respond, requester can cancel"
  on public.connections for update
  to authenticated
  using (requester_id = auth.uid() or recipient_id = auth.uid())
  with check ((requester_id = auth.uid() or recipient_id = auth.uid()) and public.can_write());

-- ============================================================
-- messages: can_write() gate on sending, plus a real server-enforced edit
-- window and an identity-pinning trigger so an edit can only ever change
-- body/edited_at, never reassign the message to a different sender,
-- conversation, or attachment.
-- ============================================================

drop policy if exists "participants can send messages" on public.messages;
create policy "participants can send messages"
  on public.messages for insert
  to authenticated
  with check (
    sender_id = auth.uid()
    and public.can_write()
    and exists (
      select 1 from public.conversations c
      where c.id = conversation_id
        and (c.participant_a_id = auth.uid() or c.participant_b_id = auth.uid())
    )
  );

drop policy if exists "sender can edit their own message" on public.messages;
create policy "sender can edit their own message"
  on public.messages for update
  to authenticated
  using (
    sender_id = auth.uid()
    and public.can_write()
    and now() - created_at < interval '15 minutes'
  )
  with check (sender_id = auth.uid());

create or replace function public.pin_message_identity()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  new.sender_id := old.sender_id;
  new.conversation_id := old.conversation_id;
  new.created_at := old.created_at;
  new.attachment_url := old.attachment_url;
  new.attachment_type := old.attachment_type;
  new.attachment_name := old.attachment_name;
  new.reply_to_id := old.reply_to_id;
  return new;
end;
$$;

drop trigger if exists pin_message_identity_trigger on public.messages;
create trigger pin_message_identity_trigger
  before update on public.messages
  for each row execute procedure public.pin_message_identity();

drop policy if exists "participants can react in their conversations" on public.message_reactions;
create policy "participants can react in their conversations"
  on public.message_reactions for insert
  to authenticated
  with check (
    user_id = auth.uid()
    and public.can_write()
    and exists (
      select 1 from public.messages m
      join public.conversations c on c.id = m.conversation_id
      where m.id = message_id
        and (c.participant_a_id = auth.uid() or c.participant_b_id = auth.uid())
    )
  );

drop policy if exists "users manage their own reactions" on public.message_reactions;
create policy "users manage their own reactions"
  on public.message_reactions for update
  to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid() and public.can_write());

-- ============================================================
-- feed: posts, comments
-- ============================================================

drop policy if exists "users create their own posts" on public.posts;
create policy "users create their own posts"
  on public.posts for insert
  to authenticated
  with check (author_id = auth.uid() and public.can_write());

drop policy if exists "users manage their own posts" on public.posts;
create policy "users manage their own posts"
  on public.posts for all
  to authenticated
  using (author_id = auth.uid() or public.is_admin())
  with check ((author_id = auth.uid() and public.can_write()) or public.is_admin());

drop policy if exists "users create their own comments" on public.post_comments;
create policy "users create their own comments"
  on public.post_comments for insert
  to authenticated
  with check (author_id = auth.uid() and public.can_write());

drop policy if exists "users manage their own comments" on public.post_comments;
create policy "users manage their own comments"
  on public.post_comments for all
  to authenticated
  using (author_id = auth.uid() or public.is_admin())
  with check ((author_id = auth.uid() and public.can_write()) or public.is_admin());

drop policy if exists "signed-in users can comment on visible projects" on public.project_comments;
create policy "signed-in users can comment on visible projects"
  on public.project_comments for insert
  to authenticated
  with check (
    author_id = auth.uid()
    and public.can_write()
    and exists (
      select 1 from public.projects p
      where p.id = project_id
        and (p.status = 'published' or p.student_id = auth.uid() or public.is_admin())
    )
  );

-- ============================================================
-- skill endorsements / reports
-- ============================================================

drop policy if exists "connected users can endorse each other's listed skills" on public.skill_endorsements;
create policy "connected users can endorse each other's listed skills"
  on public.skill_endorsements for insert
  to authenticated
  with check (
    endorser_id = auth.uid()
    and public.can_write()
    and exists (
      select 1 from public.connections c
      where c.status = 'accepted'
        and (
          (c.requester_id = auth.uid() and c.recipient_id = profile_id)
          or (c.recipient_id = auth.uid() and c.requester_id = profile_id)
        )
    )
    and exists (
      select 1 from public.profiles p
      where p.id = profile_id and skill = any(p.skills)
    )
  );

drop policy if exists "users can file project reports" on public.project_reports;
create policy "users can file project reports"
  on public.project_reports for insert
  to authenticated
  with check (reporter_id = auth.uid() and public.can_write());

drop policy if exists "users can file profile reports" on public.profile_reports;
create policy "users can file profile reports"
  on public.profile_reports for insert
  to authenticated
  with check (reporter_id = auth.uid() and public.can_write());

-- ============================================================
-- increment_project_views: match the project's own visibility rule rather
-- than blindly incrementing (and now event-logging) any id handed to it.
-- ============================================================

create or replace function public.increment_project_views(p_project_id uuid)
returns void
language plpgsql
security definer set search_path = public
as $$
begin
  if not exists (
    select 1 from public.projects
    where id = p_project_id
      and (status = 'published' or student_id = auth.uid() or public.is_admin())
  ) then
    return;
  end if;

  update public.projects set views = views + 1 where id = p_project_id;
  insert into public.project_view_events (project_id) values (p_project_id);
end;
$$;

-- ============================================================
-- profiles: anonymous visitors should only see people who actually have a
-- published project (needed for the public showcase), not every signed-up
-- user's full profile — the old policy let any unauthenticated visitor
-- scrape the entire directory, including live presence (last_seen_at).
-- ============================================================

drop policy if exists "profiles are readable by anyone" on public.profiles;
create policy "profiles are readable by anyone with a published project"
  on public.profiles for select
  to anon
  using (
    exists (select 1 from public.projects p where p.student_id = id and p.status = 'published')
  );

-- ============================================================
-- storage: block the specific content-types that turn a public bucket URL
-- into a stored-XSS vector if someone opens it directly (SVG/HTML can carry
-- a <script>, served with a content-type that executes it). Deliberately a
-- denylist rather than an allowlist on both buckets: if the `mimetype`
-- metadata key is ever absent or named differently than expected here,
-- `coalesce(..., '')` makes the check fail OPEN (upload still succeeds)
-- rather than silently breaking every avatar/project-media upload site-wide.
-- ============================================================

drop policy if exists "signed-in users can upload their own avatar" on storage.objects;
create policy "signed-in users can upload their own avatar"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = auth.uid()::text
    and coalesce(metadata ->> 'mimetype', '') not in ('text/html', 'image/svg+xml', 'application/xhtml+xml')
  );

drop policy if exists "signed-in users can upload their own project media" on storage.objects;
create policy "signed-in users can upload their own project media"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'project-media'
    and (storage.foldername(name))[1] = auth.uid()::text
    and coalesce(metadata ->> 'mimetype', '') not in ('text/html', 'image/svg+xml', 'application/xhtml+xml')
  );

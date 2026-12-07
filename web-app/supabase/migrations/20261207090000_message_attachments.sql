-- Messages were text-only (`body`), with no way to send an image, file, or
-- sticker — add optional attachment columns rather than a separate table,
-- since a message has at most one attachment and this keeps the existing
-- realtime/read paths unchanged.
alter table public.messages add column attachment_url text;
alter table public.messages add column attachment_type text check (attachment_type in ('image', 'file', 'sticker'));
alter table public.messages add column attachment_name text;

-- A message can be attachment-only (no body), but must have at least one of
-- the two.
alter table public.messages add constraint messages_body_or_attachment
  check (coalesce(body, '') <> '' or attachment_url is not null);
alter table public.messages alter column body drop not null;

-- handle_new_message() built the conversation-list preview straight from
-- body, which is blank for an attachment-only message — fall back to a
-- label for each attachment kind instead of showing nothing.
create or replace function public.handle_new_message()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  update public.conversations
  set last_message = coalesce(
        nullif(new.body, ''),
        case new.attachment_type
          when 'image' then '📷 Photo'
          when 'sticker' then '🙂 Sticker'
          else '📎 ' || coalesce(new.attachment_name, 'File')
        end
      ),
      last_message_at = new.created_at
  where id = new.conversation_id;
  return new;
end;
$$;

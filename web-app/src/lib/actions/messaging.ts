"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { requireProfile } from "@/lib/auth";
import { searchProfiles } from "@/lib/data/users";
import { isBlockedEitherWay, getBlockedIds } from "@/lib/data/blocks";
import { MESSAGE_EDIT_WINDOW_MS } from "@/lib/types";
import { safeErrorMessage } from "@/lib/safeError";

// Powers the "new message" compose search — a thin client-callable wrapper
// around the server-only searchProfiles(), scoped to exclude yourself and
// anyone blocked in either direction.
export async function searchUsersToMessage(query: string) {
  const profile = await requireProfile();
  const [results, blockedIds] = await Promise.all([
    searchProfiles(query, profile.id),
    getBlockedIds(profile.id),
  ]);
  return results
    .filter((p) => !blockedIds.includes(p.id))
    .map((p) => ({
      id: p.id,
      name: p.name,
      avatarUrl: p.avatarUrl ?? null,
      role: p.role,
      subtitle: p.role === "student" ? p.university : p.company,
    }));
}

export async function sendMessage(
  conversationId: string,
  body: string,
  attachment?: { url: string; type: "image" | "file" | "sticker"; name?: string },
  replyToId?: string,
) {
  const profile = await requireProfile();
  if (!body.trim() && !attachment) return;
  const supabase = await createClient();

  // Explicit participant check rather than leaning solely on the messages
  // INSERT policy to reject non-participants — keeps the blocked-user check
  // from silently no-opping if this lookup ever comes back empty for a
  // reason other than "not a participant" (e.g. a typo'd conversationId).
  const { data: conv } = await supabase
    .from("conversations")
    .select("participant_a_id, participant_b_id")
    .eq("id", conversationId)
    .or(`participant_a_id.eq.${profile.id},participant_b_id.eq.${profile.id}`)
    .maybeSingle();
  if (!conv) throw new Error("You can't send messages in this conversation");

  const otherId = conv.participant_a_id === profile.id ? conv.participant_b_id : conv.participant_a_id;
  if (await isBlockedEitherWay(profile.id, otherId)) {
    throw new Error("You can't message this person");
  }

  const { data, error } = await supabase
    .from("messages")
    .insert({
      conversation_id: conversationId,
      sender_id: profile.id,
      body: body.trim() || null,
      attachment_url: attachment?.url ?? null,
      attachment_type: attachment?.type ?? null,
      attachment_name: attachment?.name ?? null,
      reply_to_id: replyToId ?? null,
    })
    .select("id")
    .single();

  if (error || !data) throw new Error(error?.message ? safeErrorMessage(error.message) : "Failed to send message");

  await supabase
    .from("conversation_reads")
    .upsert({ conversation_id: conversationId, user_id: profile.id, last_read_at: new Date().toISOString() });

  revalidatePath(`/messages/${conversationId}`);
  revalidatePath("/messages");
  return { id: data.id };
}

export async function editMessage(messageId: string, body: string) {
  const profile = await requireProfile();
  const trimmed = body.trim();
  if (!trimmed) throw new Error("Message can't be empty");
  const supabase = await createClient();

  const { data: existing } = await supabase
    .from("messages")
    .select("sender_id, created_at, conversation_id")
    .eq("id", messageId)
    .maybeSingle();
  if (!existing || existing.sender_id !== profile.id) throw new Error("You can't edit this message");
  if (Date.now() - new Date(existing.created_at).getTime() > MESSAGE_EDIT_WINDOW_MS) {
    throw new Error("This message is too old to edit");
  }

  const { error } = await supabase
    .from("messages")
    .update({ body: trimmed, edited_at: new Date().toISOString() })
    .eq("id", messageId);
  if (error) throw new Error(safeErrorMessage(error.message));

  revalidatePath(`/messages/${existing.conversation_id}`);
}

export async function toggleReaction(messageId: string, emoji: string) {
  const profile = await requireProfile();
  const supabase = await createClient();

  const { data: existing } = await supabase
    .from("message_reactions")
    .select("id, emoji")
    .eq("message_id", messageId)
    .eq("user_id", profile.id)
    .maybeSingle();

  if (existing && existing.emoji === emoji) {
    await supabase.from("message_reactions").delete().eq("id", existing.id);
    return { reacted: false };
  }
  if (existing) {
    await supabase.from("message_reactions").update({ emoji }).eq("id", existing.id);
    return { reacted: true };
  }
  const { error } = await supabase
    .from("message_reactions")
    .insert({ message_id: messageId, user_id: profile.id, emoji });
  if (error) throw new Error(safeErrorMessage(error.message));
  return { reacted: true };
}

// Called directly from the conversation page's own render (not from a
// client-triggered Server Action), so it can't call revalidatePath here —
// that's only legal inside an actual Server Action invocation. The
// conversation list page already fetches fresh read-state on its own next
// visit, so no explicit revalidation is needed.
export async function markConversationRead(conversationId: string) {
  const profile = await requireProfile();
  const supabase = await createClient();
  await supabase
    .from("conversation_reads")
    .upsert({ conversation_id: conversationId, user_id: profile.id, last_read_at: new Date().toISOString() });
}

// Called from a project page when someone wants to reach out to the
// student behind it. Reuses an existing conversation for the same pair if
// one already exists, otherwise starts a new one.
export async function startConversation(projectId: string) {
  const supabase = await createClient();

  const { data: project } = await supabase
    .from("projects")
    .select("student_id")
    .eq("id", projectId)
    .single();
  if (!project) throw new Error("Project not found");

  await startConversationWithUser(project.student_id, projectId);
}

// General-purpose: start (or resume) a direct conversation with any other
// user on the platform, optionally anchored to a project (e.g. "message
// the builder" from a project page) or standalone (e.g. from their profile
// or the feed).
export async function startConversationWithUser(otherUserId: string, projectId?: string) {
  const profile = await requireProfile();
  if (otherUserId === profile.id) throw new Error("You can't message yourself");
  if (await isBlockedEitherWay(profile.id, otherUserId)) {
    throw new Error("You can't message this person");
  }
  const supabase = await createClient();

  // participant order is arbitrary; check both orderings for an existing
  // conversation with the same project (or no project) and same pair.
  let query = supabase
    .from("conversations")
    .select("id")
    .or(
      `and(participant_a_id.eq.${profile.id},participant_b_id.eq.${otherUserId}),and(participant_a_id.eq.${otherUserId},participant_b_id.eq.${profile.id})`,
    );
  query = projectId ? query.eq("project_id", projectId) : query.is("project_id", null);
  const { data: existing } = await query.maybeSingle();

  if (existing) redirect(`/messages/${existing.id}`);

  const { data: created, error } = await supabase
    .from("conversations")
    .insert({
      project_id: projectId ?? null,
      participant_a_id: profile.id,
      participant_b_id: otherUserId,
    })
    .select("id")
    .single();

  if (error || !created) throw new Error(error?.message ? safeErrorMessage(error.message) : "Could not start conversation");
  redirect(`/messages/${created.id}`);
}

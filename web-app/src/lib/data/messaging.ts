import "server-only";
import { createClient } from "@/lib/supabase/server";
import type { Conversation, Message } from "@/lib/types";

export async function getConversations(userId: string): Promise<Conversation[]> {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("conversations")
    .select(
      `
      id, project_id, participant_a_id, participant_b_id, last_message, last_message_at,
      projects ( title ),
      a:participant_a_id ( name, avatar_url, role, last_seen_at ),
      b:participant_b_id ( name, avatar_url, role, last_seen_at ),
      conversation_reads ( user_id, last_read_at )
    `,
    )
    .or(`participant_a_id.eq.${userId},participant_b_id.eq.${userId}`)
    .order("last_message_at", { ascending: false, nullsFirst: false });

  if (error || !data) return [];

  return data.map((row) => {
    const isA = row.participant_a_id === userId;
    const counterpart = isA ? row.b : row.a;
    const counterpartId = isA ? row.participant_b_id : row.participant_a_id;
    const myRead = row.conversation_reads?.find((r) => r.user_id === userId);
    const counterpartRead = row.conversation_reads?.find((r) => r.user_id === counterpartId);
    const unread = Boolean(
      row.last_message_at && (!myRead || new Date(myRead.last_read_at) < new Date(row.last_message_at)),
    );

    return {
      id: row.id,
      projectId: row.project_id ?? undefined,
      projectTitle: row.projects?.title ?? "",
      counterpartId,
      counterpartName: counterpart?.name ?? "Unknown",
      counterpartRole: (counterpart?.role as Conversation["counterpartRole"]) ?? "student",
      counterpartAvatar: counterpart?.avatar_url ?? undefined,
      counterpartLastSeenAt: counterpart?.last_seen_at ?? null,
      counterpartLastReadAt: counterpartRead?.last_read_at ?? null,
      lastMessage: row.last_message ?? "",
      lastMessageAt: row.last_message_at ?? "",
      unread,
    } satisfies Conversation;
  });
}

export async function getUnreadConversationCount(userId: string): Promise<number> {
  const conversations = await getConversations(userId);
  return conversations.filter((c) => c.unread).length;
}

export async function getConversationById(id: string) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("conversations")
    .select(
      `
      id, project_id, participant_a_id, participant_b_id,
      projects ( title ),
      a:participant_a_id ( name, avatar_url ),
      b:participant_b_id ( name, avatar_url )
    `,
    )
    .eq("id", id)
    .maybeSingle();

  if (error || !data) return null;
  return data;
}

export async function getMessages(conversationId: string, viewerId: string): Promise<Message[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("messages")
    .select("*")
    .eq("conversation_id", conversationId)
    .order("created_at", { ascending: true });

  if (error || !data) return [];

  const byId = new Map(data.map((row) => [row.id, row]));
  const messageIds = data.map((row) => row.id);

  const { data: reactionRows } = await supabase
    .from("message_reactions")
    .select("message_id, user_id, emoji")
    .in("message_id", messageIds);

  const reactionsByMessage = new Map<string, Message["reactions"]>();
  for (const r of reactionRows ?? []) {
    const list = reactionsByMessage.get(r.message_id) ?? [];
    const existing = list.find((x) => x.emoji === r.emoji);
    if (existing) {
      existing.count += 1;
      if (r.user_id === viewerId) existing.reactedByMe = true;
    } else {
      list.push({ emoji: r.emoji, count: 1, reactedByMe: r.user_id === viewerId });
    }
    reactionsByMessage.set(r.message_id, list);
  }

  return data.map((row) => {
    const replyTo = row.reply_to_id ? byId.get(row.reply_to_id) : null;
    return {
      id: row.id,
      conversationId: row.conversation_id,
      senderId: row.sender_id === viewerId ? "me" : "them",
      body: row.body ?? "",
      createdAt: row.created_at,
      attachmentUrl: row.attachment_url,
      attachmentType: row.attachment_type as Message["attachmentType"],
      attachmentName: row.attachment_name,
      editedAt: row.edited_at,
      replyToId: row.reply_to_id,
      replyPreview: replyTo
        ? { body: replyTo.body ?? "", senderId: replyTo.sender_id === viewerId ? "me" : "them" }
        : null,
      reactions: reactionsByMessage.get(row.id) ?? [],
    };
  });
}

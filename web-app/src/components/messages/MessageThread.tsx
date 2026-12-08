"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { AppNav } from "@/components/layout/AppNav";
import { ConversationList } from "@/components/messages/ConversationList";
import { NewConversationButton } from "@/components/messages/NewConversationButton";
import { Avatar } from "@/components/ui/Avatar";
import { Spinner } from "@/components/ui/Spinner";
import { EmojiPicker } from "@/components/ui/EmojiPicker";
import { sendMessage, editMessage, toggleReaction } from "@/lib/actions/messaging";
import { createClient } from "@/lib/supabase/client";
import { uploadToBucket } from "@/lib/uploads";
import { showErrorPopup } from "@/lib/popup";
import { timeAgo } from "@/lib/format";
import { StickerPicker } from "@/components/ui/StickerPicker";
import { MESSAGE_EDIT_WINDOW_MS } from "@/lib/types";
import type { Conversation, Message, Notification, Profile } from "@/lib/types";
import type { Database } from "@/lib/supabase/database.types";

type MessageRow = Database["public"]["Tables"]["messages"]["Row"];
type ConversationReadRow = Database["public"]["Tables"]["conversation_reads"]["Row"];
type ReactionRow = Database["public"]["Tables"]["message_reactions"]["Row"];
type RealtimeChannel = ReturnType<ReturnType<typeof createClient>["channel"]>;

const TYPING_IDLE_MS = 3_000;
const QUICK_REACTIONS = ["👍", "❤️", "😂", "😮", "😢", "🙏"];

export function MessageThread({
  conversations,
  conversation,
  initialMessages,
  profile,
  unreadCount,
  unreadMessageCount,
  notifications,
}: {
  conversations: Conversation[];
  conversation: Conversation;
  initialMessages: Message[];
  profile: Profile;
  unreadCount: number;
  unreadMessageCount: number;
  notifications: Notification[];
}) {
  const [messages, setMessages] = useState<Message[]>(initialMessages);
  const [draft, setDraft] = useState("");
  const [isPending, startTransition] = useTransition();
  const [isOnline, setIsOnline] = useState(false);
  const [counterpartTyping, setCounterpartTyping] = useState(false);
  const [counterpartLastReadAt, setCounterpartLastReadAt] = useState(
    conversation.counterpartLastReadAt ?? null,
  );
  const [replyingTo, setReplyingTo] = useState<Message | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState("");
  const [openReactionPickerId, setOpenReactionPickerId] = useState<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const typingTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastTypingSentRef = useRef(0);
  const channelRef = useRef<RealtimeChannel | null>(null);
  const composeRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    const el = composeRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight}px`;
  }, [draft]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length]);

  useEffect(() => {
    const supabase = createClient();
    const channel = supabase
      .channel(`conversation-${conversation.id}`, { config: { presence: { key: profile.id } } })
      .on("presence", { event: "sync" }, () => {
        const state = channel.presenceState();
        setIsOnline(Boolean(state[conversation.counterpartId]?.length));
      })
      .on("broadcast", { event: "typing" }, ({ payload }) => {
        if (payload?.userId !== conversation.counterpartId) return;
        setCounterpartTyping(true);
        if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
        typingTimeoutRef.current = setTimeout(() => setCounterpartTyping(false), TYPING_IDLE_MS);
      })
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "messages", filter: `conversation_id=eq.${conversation.id}` },
        (payload) => {
          const row = payload.new as MessageRow;
          if (row.sender_id === profile.id) return;
          setMessages((m) =>
            m.some((msg) => msg.id === row.id)
              ? m
              : [
                  ...m,
                  {
                    id: row.id,
                    conversationId: row.conversation_id,
                    senderId: "them",
                    body: row.body ?? "",
                    createdAt: row.created_at,
                    attachmentUrl: row.attachment_url,
                    attachmentType: row.attachment_type as Message["attachmentType"],
                    attachmentName: row.attachment_name,
                    editedAt: row.edited_at,
                    replyToId: row.reply_to_id,
                    status: "sent",
                  },
                ],
          );
          setCounterpartTyping(false);
        },
      )
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "messages", filter: `conversation_id=eq.${conversation.id}` },
        (payload) => {
          const row = payload.new as MessageRow;
          setMessages((m) =>
            m.map((msg) =>
              msg.id === row.id ? { ...msg, body: row.body ?? "", editedAt: row.edited_at } : msg,
            ),
          );
        },
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "message_reactions" },
        (payload) => {
          const newRow = payload.new as ReactionRow | undefined;
          const oldRow = payload.old as ReactionRow | undefined;
          // My own reactions are already applied optimistically in
          // reactToMessage() — reprocessing the echo here would double them.
          if ((newRow ?? oldRow)?.user_id === profile.id) return;
          const messageId = newRow?.message_id ?? oldRow?.message_id;
          if (!messageId) return;

          function remove(reactions: Message["reactions"], emoji: string, isMe: boolean) {
            const list = [...(reactions ?? [])];
            const idx = list.findIndex((r) => r.emoji === emoji);
            if (idx < 0) return list;
            list[idx] = { ...list[idx], count: Math.max(0, list[idx].count - 1), reactedByMe: isMe ? false : list[idx].reactedByMe };
            return list.filter((r) => r.count > 0);
          }
          function add(reactions: Message["reactions"], emoji: string, isMe: boolean) {
            const list = [...(reactions ?? [])];
            const idx = list.findIndex((r) => r.emoji === emoji);
            if (idx >= 0) list[idx] = { ...list[idx], count: list[idx].count + 1, reactedByMe: isMe || list[idx].reactedByMe };
            else list.push({ emoji, count: 1, reactedByMe: isMe });
            return list;
          }

          setMessages((m) => {
            if (!m.some((msg) => msg.id === messageId)) return m;
            return m.map((msg) => {
              if (msg.id !== messageId) return msg;
              let reactions = msg.reactions;
              const isMe = (r?: ReactionRow) => r?.user_id === profile.id;
              if (payload.eventType === "DELETE" && oldRow) {
                reactions = remove(reactions, oldRow.emoji, isMe(oldRow));
              } else if (payload.eventType === "INSERT" && newRow) {
                reactions = add(reactions, newRow.emoji, isMe(newRow));
              } else if (payload.eventType === "UPDATE" && newRow && oldRow && oldRow.emoji !== newRow.emoji) {
                reactions = add(remove(reactions, oldRow.emoji, isMe(oldRow)), newRow.emoji, isMe(newRow));
              }
              return { ...msg, reactions };
            });
          });
        },
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "conversation_reads",
          filter: `conversation_id=eq.${conversation.id}`,
        },
        (payload) => {
          const row = payload.new as ConversationReadRow | undefined;
          if (!row || row.user_id !== conversation.counterpartId) return;
          setCounterpartLastReadAt(row.last_read_at);
        },
      )
      .subscribe(async (status) => {
        if (status === "SUBSCRIBED") await channel.track({ online_at: new Date().toISOString() });
      });

    channelRef.current = channel;

    return () => {
      if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
      channelRef.current = null;
      supabase.removeChannel(channel);
    };
  }, [conversation.id, conversation.counterpartId, profile.id]);

  function broadcastTyping() {
    const now = Date.now();
    if (now - lastTypingSentRef.current < 1500) return;
    lastTypingSentRef.current = now;
    channelRef.current?.send({
      type: "broadcast",
      event: "typing",
      payload: { userId: profile.id },
    });
  }

  function send(attachment?: { url: string; type: "image" | "file" | "sticker"; name?: string }) {
    const body = draft.trim();
    if (!body && !attachment) return;
    const tempId = `temp-${Date.now()}`;
    const replyTo = replyingTo;
    setDraft("");
    setReplyingTo(null);
    setMessages((m) => [
      ...m,
      {
        id: tempId,
        conversationId: conversation.id,
        senderId: "me",
        body,
        createdAt: new Date().toISOString(),
        status: "sending",
        attachmentUrl: attachment?.url ?? null,
        attachmentType: attachment?.type ?? null,
        attachmentName: attachment?.name ?? null,
        replyToId: replyTo?.id ?? null,
        replyPreview: replyTo ? { body: replyTo.body, senderId: replyTo.senderId } : null,
      },
    ]);
    startTransition(async () => {
      try {
        const result = await sendMessage(conversation.id, body, attachment, replyTo?.id);
        setMessages((m) =>
          m.map((msg) =>
            msg.id === tempId ? { ...msg, id: result?.id ?? msg.id, status: "sent" } : msg,
          ),
        );
      } catch {
        setMessages((m) => m.map((msg) => (msg.id === tempId ? { ...msg, status: "failed" } : msg)));
      }
    });
  }

  function startEdit(message: Message) {
    setEditingId(message.id);
    setEditDraft(message.body);
  }

  function saveEdit() {
    const id = editingId;
    const body = editDraft.trim();
    if (!id || !body) return;
    setEditingId(null);
    setMessages((m) => m.map((msg) => (msg.id === id ? { ...msg, body, editedAt: new Date().toISOString() } : msg)));
    startTransition(async () => {
      try {
        await editMessage(id, body);
      } catch (err) {
        showErrorPopup("Couldn't save your edit", err instanceof Error ? err.message : undefined);
      }
    });
  }

  function reactToMessage(messageId: string, emoji: string) {
    setOpenReactionPickerId(null);
    setMessages((m) =>
      m.map((msg) => {
        if (msg.id !== messageId) return msg;
        const reactions = [...(msg.reactions ?? [])];
        const mine = reactions.find((r) => r.reactedByMe);
        let next = reactions;
        if (mine) {
          next = next
            .map((r) => (r === mine ? { ...r, count: r.count - 1, reactedByMe: false } : r))
            .filter((r) => r.count > 0);
        }
        if (!mine || mine.emoji !== emoji) {
          const idx = next.findIndex((r) => r.emoji === emoji);
          if (idx >= 0) next[idx] = { ...next[idx], count: next[idx].count + 1, reactedByMe: true };
          else next = [...next, { emoji, count: 1, reactedByMe: true }];
        }
        return { ...msg, reactions: next };
      }),
    );
    startTransition(async () => {
      try {
        await toggleReaction(messageId, emoji);
      } catch (err) {
        showErrorPopup("Couldn't react", err instanceof Error ? err.message : undefined);
      }
    });
  }

  function retry(messageId: string) {
    const target = messages.find((m) => m.id === messageId);
    if (!target) return;
    setMessages((m) => m.map((msg) => (msg.id === messageId ? { ...msg, status: "sending" } : msg)));
    startTransition(async () => {
      try {
        await sendMessage(
          conversation.id,
          target.body,
          target.attachmentUrl
            ? { url: target.attachmentUrl, type: target.attachmentType ?? "file", name: target.attachmentName ?? undefined }
            : undefined,
        );
        setMessages((m) => m.map((msg) => (msg.id === messageId ? { ...msg, status: "sent" } : msg)));
      } catch {
        setMessages((m) => m.map((msg) => (msg.id === messageId ? { ...msg, status: "failed" } : msg)));
      }
    });
  }

  const [uploadingFile, setUploadingFile] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setUploadingFile(true);
    try {
      const url = await uploadToBucket("project-media", profile.id, file);
      send({ url, type: file.type.startsWith("image/") ? "image" : "file", name: file.name });
    } catch (err) {
      showErrorPopup("Couldn't send attachment", err instanceof Error ? err.message : undefined);
    } finally {
      setUploadingFile(false);
    }
  }

  function sendSticker(emoji: string) {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="160" height="160"><text x="50%" y="50%" font-size="120" text-anchor="middle" dominant-baseline="central">${emoji}</text></svg>`;
    const url = `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
    send({ url, type: "sticker", name: emoji });
  }

  const lastMineId = [...messages].reverse().find((m) => m.senderId === "me")?.id;

  return (
    <div className="flex h-screen flex-col bg-white">
      <AppNav
        active="/messages"
        profile={profile}
        unreadCount={unreadCount}
        unreadMessageCount={unreadMessageCount}
        notifications={notifications}
      />
      <main id="main-content" className="flex flex-1 overflow-hidden">
        <aside className="hidden w-full max-w-sm shrink-0 overflow-y-auto border-r border-[var(--color-border)] sm:block">
          <div className="flex items-center justify-between px-4 py-5">
            <h1 className="font-(family-name:--font-unbounded) text-xl font-bold text-[var(--color-ink)]">
              Messages
            </h1>
            <NewConversationButton />
          </div>
          <ConversationList conversations={conversations} />
        </aside>

        <div className="flex flex-1 flex-col">
          <div className="flex items-center gap-3 border-b border-[var(--color-border)] px-6 py-4">
            <Link href="/messages" className="sm:hidden" aria-label="Back to conversations">
              <BackIcon />
            </Link>
            <Link href={`/profile/${conversation.counterpartId}`} className="relative">
              <Avatar
                name={conversation.counterpartName}
                seed={conversation.counterpartId}
                imageUrl={conversation.counterpartAvatar ?? undefined}
                size={40}
              />
              {isOnline && (
                <span
                  aria-hidden="true"
                  className="absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-white bg-[var(--color-success)]"
                />
              )}
            </Link>
            <div>
              <Link
                href={`/profile/${conversation.counterpartId}`}
                className="font-(family-name:--font-space-grotesk) text-sm font-semibold text-[var(--color-ink)]"
              >
                {conversation.counterpartName}
              </Link>
              <p
                role="status"
                className="font-(family-name:--font-space-grotesk) text-xs text-black/60"
              >
                {counterpartTyping
                  ? "Typing..."
                  : isOnline
                    ? "Online"
                    : conversation.counterpartLastSeenAt
                      ? `Last seen ${timeAgo(conversation.counterpartLastSeenAt)}`
                      : null}
              </p>
              {conversation.projectId && (
                <Link
                  href={`/projects/${conversation.projectId}`}
                  className="block font-(family-name:--font-space-grotesk) text-xs text-[var(--color-primary)]"
                >
                  {conversation.projectTitle}
                </Link>
              )}
            </div>
          </div>

          <div className="flex-1 overflow-y-auto bg-[var(--color-surface)]/40 px-6 py-6">
            {messages.length === 0 ? (
              <div className="flex h-full flex-col items-center justify-center gap-1 text-center">
                <p className="font-(family-name:--font-space-grotesk) text-sm text-black/40">
                  No messages yet.
                </p>
                <p className="font-(family-name:--font-space-grotesk) text-sm text-black/40">
                  Say hello to {conversation.counterpartName.split(" ")[0]}.
                </p>
              </div>
            ) : (
              <div className="flex flex-col gap-3">
                {messages.map((m) => {
                  const mine = m.senderId === "me";
                  const seen = mine && counterpartLastReadAt && counterpartLastReadAt >= m.createdAt;
                  const editable =
                    mine && !m.id.startsWith("temp-") && Date.now() - new Date(m.createdAt).getTime() < MESSAGE_EDIT_WINDOW_MS;
                  const isEditing = editingId === m.id;
                  return (
                    <div key={m.id} className={`group flex flex-col ${mine ? "items-end" : "items-start"}`}>
                      <div className={`flex items-end gap-1.5 ${mine ? "flex-row-reverse" : "flex-row"}`}>
                        <div
                          className={`flex max-w-[75%] flex-col gap-1 rounded-2xl px-4 py-2.5 font-(family-name:--font-space-grotesk) text-[15px] leading-6 ${
                            mine
                              ? "self-end bg-[var(--color-primary)] text-white"
                              : "self-start bg-white text-[var(--color-ink)]"
                          }`}
                        >
                          {m.replyPreview && (
                            <div
                              className={`rounded-lg border-l-4 px-2 py-1 text-xs opacity-80 ${
                                mine ? "border-white/50 bg-white/10" : "border-[var(--color-primary)]/50 bg-[var(--color-surface)]"
                              }`}
                            >
                              {m.replyPreview.senderId === "me" ? "You" : conversation.counterpartName}:{" "}
                              {m.replyPreview.body || "Attachment"}
                            </div>
                          )}
                          {m.attachmentType === "sticker" && m.attachmentUrl && (
                            /* eslint-disable-next-line @next/next/no-img-element */
                            <img src={m.attachmentUrl} alt={m.attachmentName ?? "Sticker"} className="h-20 w-20" />
                          )}
                          {m.attachmentType === "image" && m.attachmentUrl && (
                            <a href={m.attachmentUrl} target="_blank" rel="noreferrer">
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img
                                src={m.attachmentUrl}
                                alt={m.attachmentName ?? "Attached image"}
                                className="max-h-64 max-w-full rounded-xl object-cover"
                              />
                            </a>
                          )}
                          {m.attachmentType === "file" && m.attachmentUrl && (
                            <a
                              href={m.attachmentUrl}
                              target="_blank"
                              rel="noreferrer"
                              className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-sm underline ${
                                mine ? "border-white/30" : "border-black/10"
                              }`}
                            >
                              📎 {m.attachmentName ?? "Download file"}
                            </a>
                          )}
                          {isEditing ? (
                            <div className="flex flex-col gap-2">
                              <textarea
                                value={editDraft}
                                onChange={(e) => setEditDraft(e.target.value)}
                                onKeyDown={(e) => {
                                  if (e.key === "Enter" && !e.shiftKey) {
                                    e.preventDefault();
                                    saveEdit();
                                  }
                                  if (e.key === "Escape") setEditingId(null);
                                }}
                                autoFocus
                                rows={2}
                                className="w-full resize-none rounded-lg bg-white/90 px-2 py-1 text-[15px] text-[var(--color-ink)] outline-none"
                              />
                              <div className="flex justify-end gap-2 text-xs font-bold uppercase tracking-[0.03em]">
                                <button type="button" onClick={() => setEditingId(null)} className="opacity-80">
                                  Cancel
                                </button>
                                <button type="button" onClick={saveEdit} className="underline">
                                  Save
                                </button>
                              </div>
                            </div>
                          ) : (
                            m.body && <span>{m.body}</span>
                          )}
                          <span
                            className={`font-(family-name:--font-space-mono) text-[10px] ${
                              mine ? "self-end text-white/60" : "self-end text-black/60"
                            }`}
                          >
                            {m.editedAt && "Edited · "}
                            {new Date(m.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                          </span>
                        </div>

                        {!isEditing && (
                          <div className="relative flex items-center gap-0.5 opacity-0 transition-opacity group-hover:opacity-100">
                            <button
                              type="button"
                              onClick={() => setReplyingTo(m)}
                              aria-label="Reply"
                              className="flex h-7 w-7 items-center justify-center rounded-full text-sm hover:bg-black/5"
                            >
                              ↩️
                            </button>
                            <button
                              type="button"
                              onClick={() => setOpenReactionPickerId((id) => (id === m.id ? null : m.id))}
                              aria-label="React"
                              className="flex h-7 w-7 items-center justify-center rounded-full text-sm hover:bg-black/5"
                            >
                              🙂
                            </button>
                            {editable && (
                              <button
                                type="button"
                                onClick={() => startEdit(m)}
                                aria-label="Edit"
                                className="flex h-7 w-7 items-center justify-center rounded-full text-sm hover:bg-black/5"
                              >
                                ✏️
                              </button>
                            )}
                            {openReactionPickerId === m.id && (
                              <div
                                className={`pv-border pv-shadow-sm absolute bottom-full z-20 mb-1 flex gap-1 rounded-full bg-white px-2 py-1 ${
                                  mine ? "right-0" : "left-0"
                                }`}
                              >
                                {QUICK_REACTIONS.map((emoji) => (
                                  <button
                                    key={emoji}
                                    type="button"
                                    onClick={() => reactToMessage(m.id, emoji)}
                                    className="flex h-7 w-7 items-center justify-center rounded-full text-base hover:bg-[var(--color-surface)]"
                                  >
                                    {emoji}
                                  </button>
                                ))}
                              </div>
                            )}
                          </div>
                        )}
                      </div>

                      {m.reactions && m.reactions.length > 0 && (
                        <div className="mt-1 flex flex-wrap gap-1">
                          {m.reactions.map((r) => (
                            <button
                              key={r.emoji}
                              type="button"
                              onClick={() => reactToMessage(m.id, r.emoji)}
                              className={`pv-border flex items-center gap-1 rounded-full px-2 py-0.5 text-xs ${
                                r.reactedByMe ? "bg-[var(--color-primary)]/10" : "bg-white"
                              }`}
                            >
                              {r.emoji} {r.count}
                            </button>
                          ))}
                        </div>
                      )}

                      {mine && m.id === lastMineId && (
                        <p
                          role={m.status === "failed" ? "alert" : "status"}
                          className={`mt-1 font-(family-name:--font-space-mono) text-[10px] ${
                            m.status === "failed" ? "text-[var(--color-danger)]" : "text-black/60"
                          }`}
                        >
                          {m.status === "failed" ? (
                            <>
                              Failed to send ·{" "}
                              <button type="button" onClick={() => retry(m.id)} className="underline">
                                Retry
                              </button>
                            </>
                          ) : m.status === "sending" ? (
                            "Sending..."
                          ) : seen ? (
                            "Seen"
                          ) : (
                            "Sent"
                          )}
                        </p>
                      )}
                    </div>
                  );
                })}
                <div ref={messagesEndRef} />
              </div>
            )}
          </div>

          {replyingTo && (
            <div className="flex items-center justify-between border-t border-[var(--color-border)] bg-[var(--color-surface)] px-6 py-2">
              <div className="font-(family-name:--font-space-grotesk) text-xs text-black/60">
                Replying to {replyingTo.senderId === "me" ? "yourself" : conversation.counterpartName}:{" "}
                <span className="text-black/80">{replyingTo.body || "Attachment"}</span>
              </div>
              <button
                type="button"
                onClick={() => setReplyingTo(null)}
                aria-label="Cancel reply"
                className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs hover:bg-black/5"
              >
                ✕
              </button>
            </div>
          )}

          <form
            onSubmit={(e) => {
              e.preventDefault();
              send();
            }}
            className="flex items-end gap-3 border-t border-[var(--color-border)] px-6 py-4"
          >
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={uploadingFile}
              aria-label="Attach a file"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-lg hover:bg-black/5 disabled:opacity-50"
            >
              {uploadingFile ? <Spinner size={16} /> : "📎"}
            </button>
            <input ref={fileInputRef} type="file" onChange={handleFileChange} className="hidden" />
            <textarea
              ref={composeRef}
              value={draft}
              onChange={(e) => {
                setDraft(e.target.value);
                if (e.target.value.trim()) broadcastTyping();
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  send();
                }
              }}
              placeholder="Write a message..."
              rows={1}
              className="max-h-32 flex-1 resize-none overflow-y-auto rounded-3xl border-2 border-[var(--color-ink)]/15 bg-white px-5 py-3 font-(family-name:--font-space-grotesk) text-base text-[var(--color-ink)] outline-none placeholder:text-black/30 focus:border-[var(--color-primary)]"
            />
            <EmojiPicker
              onSelect={(emoji) => {
                setDraft((d) => `${d}${emoji}`);
                composeRef.current?.focus();
              }}
            />
            <StickerPicker onSelect={sendSticker} />
            <button
              type="submit"
              disabled={isPending}
              className="pv-border pv-shadow-sm flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[var(--color-accent)] font-bold text-[var(--color-ink)] disabled:opacity-50"
              aria-label="Send"
            >
              {isPending ? <Spinner size={16} /> : "→"}
            </button>
          </form>
        </div>
      </main>
    </div>
  );
}

function BackIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M15 18l-6-6 6-6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

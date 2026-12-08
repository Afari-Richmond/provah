"use client";

import { useState, useTransition } from "react";
import { Avatar } from "@/components/ui/Avatar";
import { Button } from "@/components/ui/Button";
import { addProjectComment, deleteProjectComment } from "@/lib/actions/projects";
import { showErrorPopup } from "@/lib/popup";
import { timeAgo } from "@/lib/format";
import type { Profile, ProjectComment } from "@/lib/types";

export function ProjectComments({
  projectId,
  viewer,
  initialComments,
}: {
  projectId: string;
  viewer: Profile;
  initialComments: ProjectComment[];
}) {
  const [comments, setComments] = useState(initialComments);
  const [draft, setDraft] = useState("");
  const [isPending, startTransition] = useTransition();

  function submit() {
    const body = draft.trim();
    if (!body) return;
    setDraft("");

    const tempId = `temp-${Date.now()}`;
    const optimistic: ProjectComment = {
      id: tempId,
      authorId: viewer.id,
      authorName: viewer.name,
      authorAvatar: viewer.avatarUrl,
      body,
      createdAt: new Date().toISOString(),
    };
    setComments((c) => [...c, optimistic]);

    startTransition(async () => {
      try {
        await addProjectComment(projectId, body);
      } catch (err) {
        setComments((c) => c.filter((comment) => comment.id !== tempId));
        showErrorPopup("Couldn't post comment", err instanceof Error ? err.message : undefined);
      }
    });
  }

  function remove(commentId: string) {
    setComments((c) => c.filter((comment) => comment.id !== commentId));
    startTransition(() => deleteProjectComment(commentId, projectId));
  }

  return (
    <div className="mt-14">
      <h2 className="font-(family-name:--font-unbounded) text-xl font-bold text-[var(--color-ink)]">
        Discussion {comments.length > 0 ? `(${comments.length})` : ""}
      </h2>

      <div className="mt-6 flex flex-col gap-4">
        {comments.length === 0 && (
          <p className="font-(family-name:--font-space-grotesk) text-sm text-black/50">
            No comments yet. Ask a question or leave feedback for the builder.
          </p>
        )}
        {comments.map((c) => (
          <div key={c.id} className="flex items-start gap-3">
            <Avatar name={c.authorName} seed={c.authorId} imageUrl={c.authorAvatar ?? undefined} size={32} />
            <div className="flex-1 rounded-2xl bg-[var(--color-surface)] px-4 py-2.5">
              <div className="flex items-center justify-between gap-3">
                <span className="font-(family-name:--font-space-grotesk) text-sm font-semibold text-[var(--color-ink)]">
                  {c.authorName}
                </span>
                <div className="flex items-center gap-2">
                  <span className="font-(family-name:--font-space-mono) text-[10px] text-black/40">
                    {timeAgo(c.createdAt)}
                  </span>
                  {c.authorId === viewer.id && !c.id.startsWith("temp-") && (
                    <button
                      type="button"
                      onClick={() => remove(c.id)}
                      className="font-(family-name:--font-space-mono) text-[10px] font-bold uppercase text-black/30 hover:text-[var(--color-danger)]"
                    >
                      Delete
                    </button>
                  )}
                </div>
              </div>
              <p className="mt-1 font-(family-name:--font-space-grotesk) text-sm leading-6 text-black/70">
                {c.body}
              </p>
            </div>
          </div>
        ))}
      </div>

      <div className="mt-5 flex items-start gap-3">
        <Avatar name={viewer.name} seed={viewer.id} imageUrl={viewer.avatarUrl ?? undefined} size={32} />
        <div className="flex flex-1 gap-2">
          <textarea
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                submit();
              }
            }}
            placeholder="Write a comment..."
            rows={1}
            className="flex-1 resize-none rounded-full border-2 border-[var(--color-ink)]/10 bg-white px-4 py-2 font-(family-name:--font-space-grotesk) text-sm text-[var(--color-ink)] outline-none placeholder:text-black/30 focus:border-[var(--color-primary)]"
          />
          <Button variant="primary" onClick={submit} disabled={!draft.trim()} loading={isPending}>
            Post
          </Button>
        </div>
      </div>
    </div>
  );
}

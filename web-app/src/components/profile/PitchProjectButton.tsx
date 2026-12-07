"use client";

import { useState, useTransition } from "react";
import { unstable_rethrow } from "next/navigation";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { Card } from "@/components/ui/Card";
import { startConversationWithUser } from "@/lib/actions/messaging";
import { showErrorPopup } from "@/lib/popup";

/**
 * Lets a student proactively reach out to a specific professional about one
 * of their own projects, instead of only being discoverable if that
 * professional happens to browse into it on Discover. Reuses
 * startConversationWithUser's existing projectId param — the conversation
 * thread then shows the pitched project in its header automatically.
 */
export function PitchProjectButton({
  professionalId,
  projects,
}: {
  professionalId: string;
  projects: { id: string; title: string }[];
}) {
  const [open, setOpen] = useState(false);
  const [projectId, setProjectId] = useState(projects[0]?.id ?? "");
  const [isPending, startTransition] = useTransition();

  if (projects.length === 0) return null;

  function pitch() {
    if (!projectId) return;
    startTransition(async () => {
      try {
        await startConversationWithUser(professionalId, projectId);
      } catch (err) {
        unstable_rethrow(err);
        showErrorPopup("Couldn't send your pitch", err instanceof Error ? err.message : undefined);
      }
    });
  }

  return (
    <>
      <Button variant="secondary" onClick={() => setOpen(true)}>
        Pitch a project
      </Button>
      <Modal open={open} onClose={() => setOpen(false)}>
        <Card className="w-full max-w-sm p-6" shadow="dark">
          <h3 className="font-(family-name:--font-unbounded) text-lg font-bold text-[var(--color-ink)]">
            Pitch a project
          </h3>
          <p className="mt-2 font-(family-name:--font-space-grotesk) text-sm text-black/60">
            Pick which project to share — this opens a conversation with it attached.
          </p>
          <select
            value={projectId}
            onChange={(e) => setProjectId(e.target.value)}
            className="mt-4 w-full rounded-2xl border-2 border-[var(--color-ink)]/15 bg-white px-4 py-3 font-(family-name:--font-space-grotesk) text-base text-[var(--color-ink)] outline-none focus:border-[var(--color-primary)]"
          >
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.title}
              </option>
            ))}
          </select>
          <div className="mt-6 flex justify-end gap-3">
            <Button variant="secondary" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" onClick={pitch} loading={isPending}>
              Send pitch
            </Button>
          </div>
        </Card>
      </Modal>
    </>
  );
}

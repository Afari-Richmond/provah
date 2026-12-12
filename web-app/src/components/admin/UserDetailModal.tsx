"use client";

import { useEffect, useId, useState, useTransition } from "react";
import Link from "next/link";
import { Modal } from "@/components/ui/Modal";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Avatar } from "@/components/ui/Avatar";
import { StatusPill } from "@/components/ui/Badge";
import { Spinner } from "@/components/ui/Spinner";
import { selectChevronStyle } from "@/components/ui/Field";
import { timeAgo } from "@/lib/format";
import { loadAdminUserDetail, changeUserRole, sendProjectSubmissionReminder } from "@/lib/actions/admin";
import { startConversationWithUser } from "@/lib/actions/messaging";
import type { AdminUser, AdminUserDetail } from "@/lib/data/admin";

export function UserDetailModal({
  user,
  onClose,
}: {
  user: AdminUser | null;
  onClose: () => void;
}) {
  const [loadedUserId, setLoadedUserId] = useState<string | null>(null);
  const [detail, setDetail] = useState<AdminUserDetail | null>(null);
  const [role, setRole] = useState<AdminUser["role"]>("student");
  const [roleError, setRoleError] = useState<string | null>(null);
  const [reminderState, setReminderState] = useState<"idle" | "sending" | "sent" | "error">("idle");
  const [reminderError, setReminderError] = useState<string | null>(null);
  const [, startTransition] = useTransition();
  const titleId = useId();

  // Reset for a newly-opened user during render, not in an effect — this is
  // React's own recommended pattern for "adjust state when a prop changes"
  // (see react.dev/learn/you-might-not-need-an-effect). `detail` resetting
  // to null in the same render is also what drives the loading state below,
  // so there's no separate `loading` flag to keep in sync by hand.
  if (user && user.id !== loadedUserId) {
    setLoadedUserId(user.id);
    setDetail(null);
    setRoleError(null);
    setRole(user.role);
    setReminderState("idle");
    setReminderError(null);
  }

  useEffect(() => {
    if (!user) return;
    loadAdminUserDetail(user.id, user.role).then(setDetail);
  }, [user]);

  const loading = Boolean(user) && detail === null;

  function sendReminder() {
    if (!user) return;
    setReminderState("sending");
    setReminderError(null);
    startTransition(async () => {
      try {
        await sendProjectSubmissionReminder(user.id);
        setReminderState("sent");
      } catch (err) {
        setReminderState("error");
        setReminderError(err instanceof Error ? err.message : "Couldn't send reminder.");
      }
    });
  }

  function saveRole(next: AdminUser["role"]) {
    if (!user) return;
    setRole(next);
    setRoleError(null);
    startTransition(async () => {
      try {
        await changeUserRole(user.id, next);
      } catch (err) {
        setRole(user.role);
        setRoleError(err instanceof Error ? err.message : "Couldn't change role.");
      }
    });
  }

  return (
    <Modal open={Boolean(user)} onClose={onClose} labelledBy={titleId}>
      {user && (
        <Card className="flex max-h-[85vh] w-full max-w-lg flex-col overflow-y-auto p-6" shadow="dark">
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-center gap-4">
              <Avatar name={user.name} seed={user.id} size={56} />
              <div>
                <h3 id={titleId} className="font-(family-name:--font-unbounded) text-lg font-bold text-[var(--color-ink)]">
                  {user.name}
                </h3>
                <p className="font-(family-name:--font-space-grotesk) text-xs text-black/50">
                  {user.detail} · {user.email}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="shrink-0 rounded-full border-2 border-[var(--color-ink)]/10 px-2 py-1 font-(family-name:--font-space-mono) text-xs font-bold text-black/50 hover:text-[var(--color-ink)]"
            >
              Close
            </button>
          </div>

          <div className="mt-5 flex flex-wrap gap-2">
            {user.status === "suspended" && (
              <span className="rounded-full bg-[var(--color-danger)]/10 px-3 py-1 font-(family-name:--font-space-mono) text-[10px] font-bold uppercase tracking-[0.03em] text-[var(--color-danger)]">
                Suspended
              </span>
            )}
            {user.role === "professional" && (
              <span
                className={`rounded-full px-3 py-1 font-(family-name:--font-space-mono) text-[10px] font-bold uppercase tracking-[0.03em] ${
                  user.verified
                    ? "bg-[var(--color-success)]/10 text-[var(--color-success)]"
                    : "bg-[var(--color-accent-muted)] text-[var(--color-accent)]"
                }`}
              >
                {user.verified ? "Verified" : "Unverified"}
              </span>
            )}
            <span className="rounded-full bg-[var(--color-surface)] px-3 py-1 font-(family-name:--font-space-mono) text-[10px] font-bold uppercase tracking-[0.03em] text-black/50">
              Joined {timeAgo(user.createdAt)}
            </span>
            <span className="rounded-full bg-[var(--color-surface)] px-3 py-1 font-(family-name:--font-space-mono) text-[10px] font-bold uppercase tracking-[0.03em] text-black/50">
              {user.lastSeenAt ? `Last seen ${timeAgo(user.lastSeenAt)}` : "Never seen online"}
            </span>
          </div>

          <div className="mt-5 flex flex-wrap items-center gap-3">
            <form action={() => startConversationWithUser(user.id)}>
              <Button type="submit" variant="primary">
                Message
              </Button>
            </form>
            <label className="flex items-center gap-2 font-(family-name:--font-space-mono) text-[11px] font-bold uppercase tracking-[0.03em] text-black/50">
              Role
              <select
                value={role}
                onChange={(e) => saveRole(e.target.value as AdminUser["role"])}
                className="pv-border appearance-none rounded-full bg-white py-1.5 pl-3 pr-8 font-(family-name:--font-space-grotesk) text-xs font-semibold text-[var(--color-ink)]"
                style={selectChevronStyle}
              >
                <option value="student">Student</option>
                <option value="professional">Professional</option>
                <option value="admin">Admin</option>
              </select>
            </label>
          </div>
          {roleError && (
            <p role="alert" className="mt-2 font-(family-name:--font-space-grotesk) text-xs text-[var(--color-danger)]">
              {roleError}
            </p>
          )}

          {loading && (
            <div className="mt-8 flex justify-center py-8">
              <Spinner size={28} />
            </div>
          )}

          {detail && (
            <>
              {detail.bio && (
                <p className="mt-5 font-(family-name:--font-space-grotesk) text-sm leading-6 text-black/70">
                  {detail.bio}
                </p>
              )}

              {(detail.linkedinUrl || detail.portfolioUrl) && (
                <div className="mt-3 flex gap-4 font-(family-name:--font-space-grotesk) text-xs font-semibold text-[var(--color-primary)]">
                  {detail.linkedinUrl && (
                    <a href={detail.linkedinUrl} target="_blank" rel="noopener noreferrer">
                      LinkedIn ↗
                    </a>
                  )}
                  {detail.portfolioUrl && (
                    <a href={detail.portfolioUrl} target="_blank" rel="noopener noreferrer">
                      Portfolio ↗
                    </a>
                  )}
                </div>
              )}

              {user.role === "student" && detail.projects.length === 0 && (
                <div className="mt-6">
                  <Button
                    variant="secondary"
                    onClick={sendReminder}
                    loading={reminderState === "sending"}
                    disabled={reminderState === "sent"}
                  >
                    {reminderState === "sent" ? "Reminder sent ✓" : "Remind to submit a project"}
                  </Button>
                  {reminderState === "error" && (
                    <p role="alert" className="mt-2 font-(family-name:--font-space-grotesk) text-xs text-[var(--color-danger)]">
                      {reminderError}
                    </p>
                  )}
                </div>
              )}

              {detail.projects.length > 0 && (
                <section className="mt-6">
                  <h4 className="font-(family-name:--font-space-mono) text-xs font-bold uppercase tracking-[0.05em] text-black/40">
                    Projects ({detail.projects.length})
                  </h4>
                  <div className="mt-3 flex flex-col gap-2">
                    {detail.projects.map((p) => (
                      <Link
                        key={p.id}
                        href={`/projects/${p.id}`}
                        className="flex items-center justify-between gap-3 rounded-xl border-2 border-[var(--color-ink)]/10 p-3 hover:border-[var(--color-ink)]/30"
                      >
                        <span className="font-(family-name:--font-space-grotesk) text-sm font-semibold text-[var(--color-ink)]">
                          {p.title}
                        </span>
                        <div className="flex shrink-0 items-center gap-2">
                          <span className="font-(family-name:--font-space-mono) text-[10px] text-black/50">
                            {p.views} views
                          </span>
                          <StatusPill status={p.status as "draft" | "pending_review" | "published" | "rejected"} />
                        </div>
                      </Link>
                    ))}
                  </div>
                </section>
              )}

              {detail.reportsAgainst.length > 0 && (
                <section className="mt-6">
                  <h4 className="font-(family-name:--font-space-mono) text-xs font-bold uppercase tracking-[0.05em] text-black/40">
                    Reports filed against them ({detail.reportsAgainst.length})
                  </h4>
                  <div className="mt-3 flex flex-col gap-2">
                    {detail.reportsAgainst.map((r) => (
                      <div key={r.id} className="rounded-xl bg-[var(--color-danger)]/5 p-3">
                        <p className="font-(family-name:--font-space-grotesk) text-sm text-[var(--color-ink)]">
                          {r.reason}
                        </p>
                        <p className="mt-1 font-(family-name:--font-space-mono) text-[10px] text-black/50">
                          by {r.reporterName} · {timeAgo(r.createdAt)}
                        </p>
                      </div>
                    ))}
                  </div>
                </section>
              )}

              {detail.auditEntries.length > 0 && (
                <section className="mt-6">
                  <h4 className="font-(family-name:--font-space-mono) text-xs font-bold uppercase tracking-[0.05em] text-black/40">
                    Admin history
                  </h4>
                  <div className="mt-3 flex flex-col gap-2">
                    {detail.auditEntries.map((e) => (
                      <p key={e.id} className="font-(family-name:--font-space-grotesk) text-xs text-black/60">
                        <span className="font-semibold">{e.adminName}</span> {e.action.replace(/_/g, " ")} ·{" "}
                        {timeAgo(e.createdAt)}
                      </p>
                    ))}
                  </div>
                </section>
              )}
            </>
          )}
        </Card>
      )}
    </Modal>
  );
}

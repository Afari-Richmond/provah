"use client";

import { useActionState, useId, useMemo, useRef, useState, useTransition } from "react";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Avatar } from "@/components/ui/Avatar";
import { Chip } from "@/components/ui/Badge";
import { Modal } from "@/components/ui/Modal";
import { TextField, SelectField } from "@/components/ui/Field";
import { UserDetailModal } from "./UserDetailModal";
import {
  toggleUserSuspension,
  bulkSetUserSuspension,
  loadMoreAdminUsers,
  searchAdminUsers,
  createUserByAdmin,
  type CreateUserState,
} from "@/lib/actions/admin";
import { downloadCsv } from "@/lib/csv";
import type { AdminUser } from "@/lib/data/admin";

type Filter = "all" | "student" | "professional";
type BulkAction = { suspend: boolean; ids: string[] } | null;

function exportUsers(rows: AdminUser[]) {
  downloadCsv(
    `provah-users-${new Date().toISOString().slice(0, 10)}.csv`,
    ["Name", "Email", "Role", "Detail", "Status", "Verified", "Joined"],
    rows.map((u) => [u.name, u.email, u.role, u.detail, u.status, u.verified ? "yes" : "no", u.createdAt]),
  );
}

export function UsersClient({
  initialUsers,
  hasMore = false,
}: {
  initialUsers: AdminUser[];
  hasMore?: boolean;
}) {
  const [users, setUsers] = useState(initialUsers);
  const [canLoadMore, setCanLoadMore] = useState(hasMore);
  const [loadingMore, setLoadingMore] = useState(false);
  const [filter, setFilter] = useState<Filter>("all");
  const [target, setTarget] = useState<AdminUser | null>(null);
  const [detailUser, setDetailUser] = useState<AdminUser | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [bulkAction, setBulkAction] = useState<BulkAction>(null);
  const [query, setQuery] = useState("");
  const [searchResults, setSearchResults] = useState<AdminUser[] | null>(null);
  const [searching, setSearching] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [createModalKey, setCreateModalKey] = useState(0);
  const [, startTransition] = useTransition();
  const titleId = useId();
  const bulkTitleId = useId();
  const createTitleId = useId();
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  function handleQueryChange(value: string) {
    setQuery(value);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    const q = value.trim();
    if (!q) {
      setSearchResults(null);
      setSearching(false);
      return;
    }
    setSearching(true);
    debounceRef.current = setTimeout(() => {
      searchAdminUsers(q)
        .then((results) => setSearchResults(results))
        .finally(() => setSearching(false));
    }, 300);
  }

  const source = searchResults ?? users;
  const visible = source.filter((u) => filter === "all" || u.role === filter);
  const selectedUsers = useMemo(() => source.filter((u) => selected.has(u.id)), [source, selected]);
  const selectedActiveIds = selectedUsers.filter((u) => u.status === "active").map((u) => u.id);
  const selectedSuspendedIds = selectedUsers.filter((u) => u.status === "suspended").map((u) => u.id);

  function toggleSelected(id: string, checked: boolean) {
    setSelected((s) => {
      const next = new Set(s);
      if (checked) next.add(id);
      else next.delete(id);
      return next;
    });
  }

  function toggleSelectAllVisible(checked: boolean) {
    setSelected((s) => {
      const next = new Set(s);
      for (const u of visible) {
        if (checked) next.add(u.id);
        else next.delete(u.id);
      }
      return next;
    });
  }

  async function loadMore() {
    setLoadingMore(true);
    try {
      const next = await loadMoreAdminUsers(users.length);
      setUsers((list) => [...list, ...next]);
      if (next.length === 0) setCanLoadMore(false);
    } finally {
      setLoadingMore(false);
    }
  }

  function applyStatusChange(id: string, status: AdminUser["status"]) {
    setUsers((list) => list.map((u) => (u.id === id ? { ...u, status } : u)));
    setSearchResults((list) => (list ? list.map((u) => (u.id === id ? { ...u, status } : u)) : list));
  }

  function confirmToggle() {
    if (!target) return;
    const nextSuspended = target.status === "active";
    applyStatusChange(target.id, nextSuspended ? "suspended" : "active");
    startTransition(() => toggleUserSuspension(target.id, nextSuspended));
    setTarget(null);
  }

  function confirmBulk() {
    if (!bulkAction) return;
    const { suspend, ids } = bulkAction;
    for (const id of ids) applyStatusChange(id, suspend ? "suspended" : "active");
    setSelected(new Set());
    setBulkAction(null);
    startTransition(() => bulkSetUserSuspension(ids, suspend));
  }

  return (
    <>
      <div className="mt-6 flex flex-wrap items-center gap-3">
        <input
          type="search"
          value={query}
          onChange={(e) => handleQueryChange(e.target.value)}
          placeholder="Search by name or email..."
          className="pv-border min-w-[240px] flex-1 rounded-full bg-white px-4 py-2 font-(family-name:--font-space-grotesk) text-sm text-[var(--color-ink)] placeholder:text-black/40"
        />
        <Button variant="secondary" onClick={() => exportUsers(visible)}>
          Export CSV
        </Button>
        <Button variant="primary" onClick={() => setCreateOpen(true)}>
          + New user
        </Button>
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-2">
          <Chip active={filter === "all"} onClick={() => setFilter("all")}>
            All
          </Chip>
          <Chip active={filter === "student"} onClick={() => setFilter("student")}>
            Students
          </Chip>
          <Chip active={filter === "professional"} onClick={() => setFilter("professional")}>
            Professionals
          </Chip>
        </div>
        {visible.length > 0 && (
          <label className="flex items-center gap-2 font-(family-name:--font-space-grotesk) text-xs text-black/50">
            <input
              type="checkbox"
              checked={visible.every((u) => selected.has(u.id))}
              onChange={(e) => toggleSelectAllVisible(e.target.checked)}
              className="h-4 w-4 rounded border-2 border-[var(--color-ink)]/20 accent-[var(--color-primary)]"
            />
            Select all
          </label>
        )}
      </div>

      {selected.size > 0 && (
        <Card className="mt-4 flex flex-wrap items-center justify-between gap-3 p-4" shadow="dark">
          <p className="font-(family-name:--font-space-grotesk) text-sm text-[var(--color-ink)]">
            {selected.size} selected
          </p>
          <div className="flex gap-2">
            <Button
              variant="secondary"
              className="border-[var(--color-danger)] text-[var(--color-danger)]"
              disabled={selectedActiveIds.length === 0}
              onClick={() => setBulkAction({ suspend: true, ids: selectedActiveIds })}
            >
              Suspend {selectedActiveIds.length || ""}
            </Button>
            <Button
              variant="secondary"
              disabled={selectedSuspendedIds.length === 0}
              onClick={() => setBulkAction({ suspend: false, ids: selectedSuspendedIds })}
            >
              Reactivate {selectedSuspendedIds.length || ""}
            </Button>
          </div>
        </Card>
      )}

      <div className="mt-6 flex flex-col gap-3">
        {visible.length === 0 && (
          <Card className="p-8 text-center" shadow="dark">
            <p className="font-(family-name:--font-space-grotesk) text-sm text-black/50">
              {searching ? "Searching..." : 'No users match. Try "All" or a different search.'}
            </p>
          </Card>
        )}
        {visible.map((u) => (
          <Card key={u.id} className="flex items-center justify-between gap-4 p-5" shadow="dark">
            <div className="flex items-center gap-4">
              <input
                type="checkbox"
                checked={selected.has(u.id)}
                onChange={(e) => toggleSelected(u.id, e.target.checked)}
                aria-label={`Select ${u.name}`}
                className="h-4 w-4 shrink-0 rounded border-2 border-[var(--color-ink)]/20 accent-[var(--color-primary)]"
              />
              <button
                type="button"
                onClick={() => setDetailUser(u)}
                className="flex items-center gap-4 text-left"
              >
                <Avatar name={u.name} seed={u.id} size={44} />
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-(family-name:--font-space-grotesk) text-sm font-semibold text-[var(--color-ink)] hover:underline">
                      {u.name}
                    </span>
                    <span className="rounded-full bg-[var(--color-surface)] px-2 py-0.5 font-(family-name:--font-space-mono) text-[10px] font-bold uppercase tracking-[0.03em] text-black/50">
                      {u.role}
                    </span>
                    {u.status === "suspended" && (
                      <span className="rounded-full bg-[var(--color-danger)]/10 px-2 py-0.5 font-(family-name:--font-space-mono) text-[10px] font-bold uppercase tracking-[0.03em] text-[var(--color-danger)]">
                        Suspended
                      </span>
                    )}
                  </div>
                  <p className="font-(family-name:--font-space-grotesk) text-xs text-black/50">
                    {u.detail} · {u.email}
                  </p>
                </div>
              </button>
            </div>
            <Button
              variant="secondary"
              className={u.status === "active" ? "border-[var(--color-danger)] text-[var(--color-danger)]" : ""}
              onClick={() => setTarget(u)}
            >
              {u.status === "active" ? "Suspend" : "Reactivate"}
            </Button>
          </Card>
        ))}
      </div>

      {canLoadMore && !searchResults && (
        <div className="mt-6 flex justify-center">
          <Button variant="secondary" onClick={loadMore} loading={loadingMore}>
            {loadingMore ? "Loading..." : "Load more"}
          </Button>
        </div>
      )}

      <UserDetailModal user={detailUser} onClose={() => setDetailUser(null)} />

      <Modal open={Boolean(target)} onClose={() => setTarget(null)} labelledBy={titleId}>
        {target && (
          <Card className="w-full max-w-sm p-6" shadow="dark">
            <h3 id={titleId} className="font-(family-name:--font-unbounded) text-lg font-bold text-[var(--color-ink)]">
              {target.status === "active" ? "Suspend" : "Reactivate"} {target.name}?
            </h3>
            <p className="mt-2 font-(family-name:--font-space-grotesk) text-sm text-black/60">
              {target.status === "active"
                ? "They won't be able to log in or be visible on Discover until reactivated."
                : "They'll regain full access immediately."}
            </p>
            <div className="mt-6 flex justify-end gap-3">
              <Button variant="secondary" onClick={() => setTarget(null)}>
                Cancel
              </Button>
              <Button variant="primary" onClick={confirmToggle}>
                Confirm
              </Button>
            </div>
          </Card>
        )}
      </Modal>

      <Modal open={Boolean(bulkAction)} onClose={() => setBulkAction(null)} labelledBy={bulkTitleId}>
        {bulkAction && (
          <Card className="w-full max-w-sm p-6" shadow="dark">
            <h3 id={bulkTitleId} className="font-(family-name:--font-unbounded) text-lg font-bold text-[var(--color-ink)]">
              {bulkAction.suspend ? "Suspend" : "Reactivate"} {bulkAction.ids.length} account
              {bulkAction.ids.length === 1 ? "" : "s"}?
            </h3>
            <p className="mt-2 font-(family-name:--font-space-grotesk) text-sm text-black/60">
              {bulkAction.suspend
                ? "They won't be able to log in or be visible on Discover until reactivated."
                : "They'll regain full access immediately."}
            </p>
            <div className="mt-6 flex justify-end gap-3">
              <Button variant="secondary" onClick={() => setBulkAction(null)}>
                Cancel
              </Button>
              <Button variant="primary" onClick={confirmBulk}>
                Confirm
              </Button>
            </div>
          </Card>
        )}
      </Modal>

      <CreateUserModal
        key={createModalKey}
        open={createOpen}
        onClose={() => {
          setCreateOpen(false);
          // Remounts the form on next open so a prior success/error state
          // from useActionState doesn't linger on a fresh "New user" click.
          setCreateModalKey((k) => k + 1);
        }}
        titleId={createTitleId}
      />
    </>
  );
}

const createUserInitialState: CreateUserState = { error: null, createdEmail: null };

function CreateUserModal({
  open,
  onClose,
  titleId,
}: {
  open: boolean;
  onClose: () => void;
  titleId: string;
}) {
  const [state, formAction, pending] = useActionState(createUserByAdmin, createUserInitialState);

  return (
    <Modal open={open} onClose={onClose} labelledBy={titleId}>
      {state.createdEmail ? (
        <Card className="w-full max-w-sm p-6" shadow="dark">
          <h3 id={titleId} className="font-(family-name:--font-unbounded) text-lg font-bold text-[var(--color-ink)]">
            Invite sent
          </h3>
          <p className="mt-2 font-(family-name:--font-space-grotesk) text-sm text-black/60">
            An email with a link to set their password was sent to{" "}
            <strong>{state.createdEmail}</strong>.
          </p>
          <div className="mt-6 flex justify-end">
            <Button variant="primary" onClick={onClose}>
              Done
            </Button>
          </div>
        </Card>
      ) : (
        <Card className="w-full max-w-sm p-6" shadow="dark">
          <h3 id={titleId} className="font-(family-name:--font-unbounded) text-lg font-bold text-[var(--color-ink)]">
            Create a new user
          </h3>
          <p className="mt-2 font-(family-name:--font-space-grotesk) text-sm text-black/60">
            They&apos;ll get an email with a link to set their own password. Mainly for adding
            other admins — there&apos;s no public signup path for that role.
          </p>
          <form action={formAction} className="mt-5 flex flex-col gap-4">
            <TextField label="Full name" name="name" required placeholder="e.g. Ama Boateng" />
            <TextField
              label="Email"
              name="email"
              type="email"
              required
              placeholder="ama@provah.live"
            />
            <SelectField label="Role" name="role" defaultValue="admin">
              <option value="admin">Admin</option>
              <option value="professional">Professional</option>
              <option value="student">Student</option>
            </SelectField>
            {state.error && (
              <p className="font-(family-name:--font-space-grotesk) text-sm text-[var(--color-danger)]">
                {state.error}
              </p>
            )}
            <div className="mt-1 flex justify-end gap-3">
              <Button type="button" variant="secondary" onClick={onClose} disabled={pending}>
                Cancel
              </Button>
              <Button type="submit" variant="primary" loading={pending}>
                {pending ? "Creating..." : "Create & send invite"}
              </Button>
            </div>
          </form>
        </Card>
      )}
    </Modal>
  );
}

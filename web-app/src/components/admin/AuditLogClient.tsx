"use client";

import { useMemo, useState } from "react";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { selectChevronStyle } from "@/components/ui/Field";
import { loadMoreAuditLog } from "@/lib/actions/admin";
import { timeAgo } from "@/lib/format";
import type { AuditLogEntry } from "@/lib/data/admin";

const ACTION_LABELS: Record<string, string> = {
  suspend_user: "suspended",
  reactivate_user: "reactivated",
  verify_professional: "verified",
  decline_professional: "declined",
  approve_project: "approved",
  reject_project: "rejected",
  resolved_project_report: "resolved a report on",
  dismissed_project_report: "dismissed a report on",
  resolved_profile_report: "resolved a report on",
  dismissed_profile_report: "dismissed a report on",
  change_role: "changed the role of",
};

export function AuditLogClient({
  initialEntries,
  hasMore,
}: {
  initialEntries: AuditLogEntry[];
  hasMore: boolean;
}) {
  const [entries, setEntries] = useState(initialEntries);
  const [canLoadMore, setCanLoadMore] = useState(hasMore);
  const [loadingMore, setLoadingMore] = useState(false);
  const [query, setQuery] = useState("");
  const [actionFilter, setActionFilter] = useState("all");

  const actionTypes = useMemo(() => Array.from(new Set(entries.map((e) => e.action))).sort(), [entries]);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return entries.filter((e) => {
      if (actionFilter !== "all" && e.action !== actionFilter) return false;
      if (!q) return true;
      return (
        e.adminName.toLowerCase().includes(q) ||
        e.action.toLowerCase().includes(q) ||
        e.targetType.toLowerCase().includes(q) ||
        (e.targetId ?? "").toLowerCase().includes(q) ||
        (e.detail ?? "").toLowerCase().includes(q)
      );
    });
  }, [entries, query, actionFilter]);

  async function loadMore() {
    setLoadingMore(true);
    try {
      const next = await loadMoreAuditLog(entries.length);
      setEntries((list) => [...list, ...next]);
      if (next.length === 0) setCanLoadMore(false);
    } finally {
      setLoadingMore(false);
    }
  }

  return (
    <div className="mt-6 flex flex-col gap-3">
      <div className="flex flex-wrap gap-3">
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search admin, action, or target..."
          className="pv-border min-w-[240px] flex-1 rounded-full bg-white px-4 py-2 font-(family-name:--font-space-grotesk) text-sm text-[var(--color-ink)] placeholder:text-black/40"
        />
        <select
          value={actionFilter}
          onChange={(e) => setActionFilter(e.target.value)}
          className="pv-border appearance-none rounded-full bg-white py-2 pl-4 pr-9 font-(family-name:--font-space-mono) text-xs font-bold uppercase tracking-[0.03em] text-[var(--color-ink)]"
          style={selectChevronStyle}
        >
          <option value="all">All actions</option>
          {actionTypes.map((a) => (
            <option key={a} value={a}>
              {ACTION_LABELS[a] ?? a}
            </option>
          ))}
        </select>
      </div>

      {visible.length === 0 && (
        <Card className="p-8 text-center" shadow="dark">
          <p className="font-(family-name:--font-space-grotesk) text-sm text-black/50">
            {entries.length === 0 ? "No admin actions recorded yet." : "No entries match this search."}
          </p>
        </Card>
      )}

      {visible.map((entry) => (
        <Card key={entry.id} className="flex items-center justify-between gap-4 p-4" shadow="dark">
          <p className="font-(family-name:--font-space-grotesk) text-sm text-[var(--color-ink)]">
            <span className="font-semibold">{entry.adminName}</span>{" "}
            {ACTION_LABELS[entry.action] ?? entry.action}{" "}
            <span className="font-(family-name:--font-space-mono) text-xs text-black/60">
              {entry.targetType} · {entry.targetId?.slice(0, 8)}
            </span>
            {entry.detail && (
              <span className="block text-xs text-black/50">&quot;{entry.detail}&quot;</span>
            )}
          </p>
          <span className="shrink-0 font-(family-name:--font-space-mono) text-xs text-black/60">
            {timeAgo(entry.createdAt)}
          </span>
        </Card>
      ))}

      {canLoadMore && (
        <div className="mt-4 flex justify-center">
          <Button variant="secondary" onClick={loadMore} loading={loadingMore}>
            {loadingMore ? "Loading..." : "Load more"}
          </Button>
        </div>
      )}
    </div>
  );
}

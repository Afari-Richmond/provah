"use client";

import { useMemo, useState } from "react";
import { PersonCard } from "@/components/people/PersonCard";
import { loadMorePeople } from "@/lib/actions/people";
import type { Profile, Role } from "@/lib/types";

type RoleFilter = "all" | "student" | "professional";

export function PeopleClient({
  initialPeople,
  viewer,
  viewerProjects,
  hasMore,
  roleCounts,
}: {
  initialPeople: Profile[];
  viewer: Profile;
  viewerProjects: { id: string; title: string }[];
  hasMore: boolean;
  roleCounts: Record<string, number>;
}) {
  const [people, setPeople] = useState(initialPeople);
  const [canLoadMore, setCanLoadMore] = useState(hasMore);
  const [loadingMore, setLoadingMore] = useState(false);
  const [query, setQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState<RoleFilter>("all");

  async function loadMore() {
    setLoadingMore(true);
    try {
      const role = roleFilter === "all" ? undefined : (roleFilter as Exclude<Role, "admin">);
      const next = await loadMorePeople(people.length, role);
      setPeople((list) => [...list, ...next]);
      if (next.length === 0) setCanLoadMore(false);
    } finally {
      setLoadingMore(false);
    }
  }

  async function changeRoleFilter(next: RoleFilter) {
    setRoleFilter(next);
    if (next === "all") {
      setPeople(initialPeople);
      setCanLoadMore(hasMore);
      return;
    }
    setLoadingMore(true);
    try {
      const first = await loadMorePeople(0, next);
      setPeople(first);
      setCanLoadMore(first.length > 0);
    } finally {
      setLoadingMore(false);
    }
  }

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return people.filter((p) => {
      const matchesRole = roleFilter === "all" || p.role === roleFilter;
      const matchesQuery =
        !q ||
        p.name.toLowerCase().includes(q) ||
        (p.university ?? "").toLowerCase().includes(q) ||
        (p.company ?? "").toLowerCase().includes(q) ||
        (p.fieldOfStudy ?? "").toLowerCase().includes(q) ||
        (p.title ?? "").toLowerCase().includes(q);
      return matchesRole && matchesQuery;
    });
  }, [people, query, roleFilter]);

  return (
    <div>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search by name, university, company..."
          className="w-full rounded-full border-2 border-[var(--color-ink)]/15 bg-white px-5 py-3 font-(family-name:--font-space-grotesk) text-base outline-none placeholder:text-black/30 focus:border-[var(--color-primary)] sm:max-w-sm"
        />
        <div className="flex items-center gap-2">
          {(["all", "student", "professional"] as const).map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => changeRoleFilter(r)}
              className={`rounded-full border-2 px-4 py-2 font-(family-name:--font-space-mono) text-xs font-bold uppercase tracking-[0.03em] ${
                roleFilter === r
                  ? "border-[var(--color-ink)] bg-[var(--color-ink)] text-white"
                  : "border-[var(--color-ink)]/15 text-black/60"
              }`}
            >
              {r === "all" ? `All (${(roleCounts.student ?? 0) + (roleCounts.professional ?? 0)})` : null}
              {r === "student" ? `Students (${roleCounts.student ?? 0})` : null}
              {r === "professional" ? `Professionals (${roleCounts.professional ?? 0})` : null}
            </button>
          ))}
        </div>
      </div>

      {filtered.length > 0 ? (
        <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((p) => (
            <PersonCard key={p.id} person={p} viewer={viewer} viewerProjects={viewerProjects} />
          ))}
        </div>
      ) : (
        <div className="mt-16 text-center font-(family-name:--font-space-grotesk) text-sm text-black/50">
          No one matches yet. Try a different search or filter.
        </div>
      )}

      {canLoadMore && !query && (
        <div className="mt-8 text-center">
          <button
            type="button"
            onClick={loadMore}
            disabled={loadingMore}
            className="rounded-full border-2 border-[var(--color-ink)]/15 bg-white px-7 py-3 font-(family-name:--font-space-mono) text-xs font-bold uppercase tracking-[0.03em] text-[var(--color-ink)] disabled:opacity-60"
          >
            {loadingMore ? "Loading..." : "Load more"}
          </button>
        </div>
      )}
    </div>
  );
}

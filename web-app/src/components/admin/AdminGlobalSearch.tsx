"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { searchAdminGlobal } from "@/lib/actions/admin";
import type { AdminSearchResult } from "@/lib/data/admin";

export function AdminGlobalSearch() {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<AdminSearchResult[]>([]);
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  function handleQueryChange(value: string) {
    setQuery(value);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    const q = value.trim();
    if (q.length < 2) {
      setResults([]);
      return;
    }
    debounceRef.current = setTimeout(() => {
      searchAdminGlobal(q).then((r) => {
        setResults(r);
        setOpen(true);
      });
    }, 250);
  }

  useEffect(() => {
    function onPointerDown(e: PointerEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, []);

  return (
    <div ref={containerRef} className="relative hidden w-56 lg:block">
      <input
        type="search"
        value={query}
        onChange={(e) => handleQueryChange(e.target.value)}
        onFocus={() => results.length > 0 && setOpen(true)}
        placeholder="Search anything..."
        aria-label="Search users and projects"
        className="pv-border w-full rounded-full bg-[var(--color-surface)] px-4 py-1.5 font-(family-name:--font-space-grotesk) text-xs text-[var(--color-ink)] placeholder:text-black/40"
      />
      {open && results.length > 0 && (
        <div className="pv-border absolute left-0 right-0 top-full z-10 mt-2 max-h-80 overflow-y-auto rounded-2xl bg-white p-2 shadow-lg">
          {results.map((r) => (
            <Link
              key={`${r.type}-${r.id}`}
              href={r.href}
              onClick={() => setOpen(false)}
              className="block rounded-xl px-3 py-2 hover:bg-[var(--color-surface)]"
            >
              <p className="font-(family-name:--font-space-grotesk) text-sm font-semibold text-[var(--color-ink)]">
                {r.title}
              </p>
              <p className="font-(family-name:--font-space-mono) text-[10px] uppercase tracking-[0.03em] text-black/50">
                {r.subtitle}
              </p>
            </Link>
          ))}
        </div>
      )}
      {open && query.trim().length >= 2 && results.length === 0 && (
        <div className="pv-border absolute left-0 right-0 top-full z-10 mt-2 rounded-2xl bg-white p-3 shadow-lg">
          <p className="font-(family-name:--font-space-grotesk) text-xs text-black/50">No matches.</p>
        </div>
      )}
    </div>
  );
}

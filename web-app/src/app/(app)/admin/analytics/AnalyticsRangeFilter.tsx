"use client";

import { useState, useTransition } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import type { AnalyticsRangeKey } from "@/lib/data/admin";

const OPTIONS: { key: AnalyticsRangeKey; label: string }[] = [
  { key: "today", label: "Today" },
  { key: "yesterday", label: "Yesterday" },
  { key: "week", label: "This week" },
  { key: "custom", label: "Custom" },
];

const todayIso = () => new Date().toISOString().slice(0, 10);

export function AnalyticsRangeFilter({
  activeRange,
  from,
  to,
}: {
  activeRange: AnalyticsRangeKey;
  from?: string;
  to?: string;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [isPending, startTransition] = useTransition();
  const [showCustom, setShowCustom] = useState(activeRange === "custom");
  const [fromDate, setFromDate] = useState(from ?? "");
  const [toDate, setToDate] = useState(to ?? todayIso());

  function apply(range: AnalyticsRangeKey, nextFrom?: string, nextTo?: string) {
    const params = new URLSearchParams(searchParams.toString());
    params.set("range", range);
    if (range === "custom" && nextFrom) {
      params.set("from", nextFrom);
      params.set("to", nextTo || nextFrom);
    } else {
      params.delete("from");
      params.delete("to");
    }
    startTransition(() => {
      router.push(`${pathname}?${params.toString()}`, { scroll: false });
    });
  }

  return (
    <div className="mt-4 flex flex-wrap items-center gap-2">
      {OPTIONS.map((o) => (
        <button
          key={o.key}
          type="button"
          onClick={() => {
            if (o.key === "custom") {
              setShowCustom(true);
              if (fromDate) apply("custom", fromDate, toDate);
            } else {
              setShowCustom(false);
              apply(o.key);
            }
          }}
          aria-pressed={activeRange === o.key}
          className={`shrink-0 rounded-full px-4 py-2 font-(family-name:--font-space-mono) text-xs font-bold uppercase tracking-[0.05em] transition-colors ${
            activeRange === o.key
              ? "bg-[var(--color-ink)] text-white"
              : "pv-border bg-white text-black/60 hover:text-[var(--color-ink)]"
          }`}
        >
          {o.label}
        </button>
      ))}

      {showCustom && (
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="date"
            value={fromDate}
            max={toDate || todayIso()}
            onChange={(e) => {
              const value = e.target.value;
              setFromDate(value);
              if (value) apply("custom", value, toDate);
            }}
            className="pv-border rounded-full bg-white px-3 py-2 font-(family-name:--font-space-mono) text-xs text-[var(--color-ink)]"
          />
          <span className="font-(family-name:--font-space-mono) text-xs text-black/40">to</span>
          <input
            type="date"
            value={toDate}
            min={fromDate || undefined}
            max={todayIso()}
            onChange={(e) => {
              const value = e.target.value;
              setToDate(value);
              if (fromDate) apply("custom", fromDate, value);
            }}
            className="pv-border rounded-full bg-white px-3 py-2 font-(family-name:--font-space-mono) text-xs text-[var(--color-ink)]"
          />
        </div>
      )}

      {isPending && (
        <span className="font-(family-name:--font-space-mono) text-[10px] font-bold uppercase tracking-[0.05em] text-black/40">
          Updating…
        </span>
      )}
    </div>
  );
}

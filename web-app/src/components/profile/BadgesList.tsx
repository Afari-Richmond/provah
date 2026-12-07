import { BADGES, type BadgeKey } from "@/lib/badges";

export function BadgesList({ badges }: { badges: string[] }) {
  const known = badges.filter((b): b is BadgeKey => b in BADGES);
  if (known.length === 0) return null;

  return (
    <div className="mt-3 flex flex-wrap gap-2">
      {known.map((key) => (
        <span
          key={key}
          title={BADGES[key].description}
          className="inline-flex items-center gap-1.5 rounded-full border-2 border-[var(--color-ink)]/10 bg-[var(--color-surface)] px-3 py-1 font-(family-name:--font-space-grotesk) text-xs font-semibold text-[var(--color-ink)]"
        >
          <span aria-hidden="true">{BADGES[key].emoji}</span>
          {BADGES[key].label}
        </span>
      ))}
    </div>
  );
}

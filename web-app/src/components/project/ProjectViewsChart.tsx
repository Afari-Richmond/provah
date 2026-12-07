import { Card } from "@/components/ui/Card";

export function ProjectViewsChart({ data }: { data: { date: string; views: number }[] }) {
  const max = Math.max(1, ...data.map((d) => d.views));
  const total = data.reduce((sum, d) => sum + d.views, 0);

  return (
    <Card className="mt-4 p-5" shadow="dark">
      <div className="flex items-baseline justify-between">
        <h3 className="font-(family-name:--font-space-mono) text-xs font-bold uppercase tracking-[0.05em] text-black/40">
          Views, last {data.length} days
        </h3>
        <span className="font-(family-name:--font-space-grotesk) text-sm font-bold text-[var(--color-ink)]">
          {total}
        </span>
      </div>
      <div className="mt-4 flex h-16 items-end gap-[2px]">
        {data.map((d) => (
          <div
            key={d.date}
            title={`${d.date}: ${d.views} view${d.views === 1 ? "" : "s"}`}
            className="flex-1 rounded-t-sm bg-[var(--color-primary)]"
            style={{ height: `${Math.max(4, (d.views / max) * 100)}%` }}
          />
        ))}
      </div>
    </Card>
  );
}

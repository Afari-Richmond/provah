import Link from "next/link";
import { AdminNavBar } from "@/components/layout/AdminNavBar";
import { Card } from "@/components/ui/Card";
import { StatCard } from "@/components/ui/StatCard";
import { Eyebrow } from "@/components/ui/Badge";
import { getAdminDashboardSummary } from "@/lib/data/admin";
import { requireRole } from "@/lib/auth";

export default async function AdminDashboardPage() {
  const admin = await requireRole("admin");
  const summary = await getAdminDashboardSummary();

  return (
    <div className="min-h-screen bg-white">
      <AdminNavBar active="/admin/dashboard" />

      <main id="main-content" className="mx-auto max-w-4xl px-6 py-10 sm:px-10">
        <Eyebrow>Overview</Eyebrow>
        <h1 className="mt-3 font-(family-name:--font-unbounded) text-[32px] font-bold leading-tight text-[var(--color-ink)]">
          Welcome back, {admin.name.split(" ")[0]}
        </h1>

        {summary.needsAttention.length > 0 ? (
          <Card className="mt-6 flex flex-col gap-3 border-[var(--color-accent)] bg-[var(--color-accent-muted)] p-5" shadow="dark">
            <p className="font-(family-name:--font-space-mono) text-xs font-bold uppercase tracking-[0.05em] text-[var(--color-accent)]">
              Needs attention
            </p>
            <ul className="flex flex-col gap-2">
              {summary.needsAttention.map((item) => (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    className="font-(family-name:--font-space-grotesk) text-sm font-semibold text-[var(--color-ink)] hover:underline"
                  >
                    {item.label} →
                  </Link>
                </li>
              ))}
            </ul>
          </Card>
        ) : (
          <Card className="mt-6 p-5" shadow="dark">
            <p className="font-(family-name:--font-space-grotesk) text-sm text-black/60">
              Nothing needs attention right now. Nice work staying on top of it.
            </p>
          </Card>
        )}

        <div className="mt-8 grid grid-cols-2 gap-4 sm:grid-cols-3">
          <StatCard value={summary.signupsToday} label="Signups today" />
          <StatCard value={summary.signupsThisWeek} label="Signups this week" />
          <StatCard value={summary.activeUsers} label="Active users" />
          <StatCard value={summary.pendingProfessionalsCount} label="Awaiting verification" />
          <StatCard value={summary.pendingProjectsCount} label="Awaiting review" />
          <StatCard value={summary.openReportsCount} label="Open reports" />
        </div>

        <div className="mt-8 grid grid-cols-2 gap-4 sm:grid-cols-4">
          <Link href="/admin/review-queue" className="pv-border rounded-2xl p-4 text-center hover:bg-[var(--color-surface)]">
            <span className="font-(family-name:--font-space-grotesk) text-sm font-semibold text-[var(--color-ink)]">
              Review queue
            </span>
          </Link>
          <Link href="/admin/professionals" className="pv-border rounded-2xl p-4 text-center hover:bg-[var(--color-surface)]">
            <span className="font-(family-name:--font-space-grotesk) text-sm font-semibold text-[var(--color-ink)]">
              Professionals
            </span>
          </Link>
          <Link href="/admin/reports" className="pv-border rounded-2xl p-4 text-center hover:bg-[var(--color-surface)]">
            <span className="font-(family-name:--font-space-grotesk) text-sm font-semibold text-[var(--color-ink)]">
              Reports
            </span>
          </Link>
          <Link href="/admin/users" className="pv-border rounded-2xl p-4 text-center hover:bg-[var(--color-surface)]">
            <span className="font-(family-name:--font-space-grotesk) text-sm font-semibold text-[var(--color-ink)]">
              Users
            </span>
          </Link>
        </div>
      </main>
    </div>
  );
}

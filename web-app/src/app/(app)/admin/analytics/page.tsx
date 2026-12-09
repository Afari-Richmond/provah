import { AdminNavBar } from "@/components/layout/AdminNavBar";
import { Card } from "@/components/ui/Card";
import { StatCard } from "@/components/ui/StatCard";
import { Eyebrow } from "@/components/ui/Badge";
import { getAdminAnalytics } from "@/lib/data/admin";
import { requireRole } from "@/lib/auth";

export default async function AdminAnalyticsPage() {
  await requireRole("admin");
  const {
    students,
    professionals,
    approvalRate,
    pending,
    avgTurnaroundDays,
    signupsByWeek,
    totalProjects,
    publishRate,
    avgViewsPerProject,
    topUniversities,
    topFields,
  } = await getAdminAnalytics();

  const maxSignups = Math.max(1, ...signupsByWeek.map((w) => w.students + w.professionals));

  return (
    <div className="min-h-screen bg-white">
      <AdminNavBar active="/admin/analytics" />

      <main id="main-content" className="mx-auto max-w-4xl px-6 py-10 sm:px-10">
        <Eyebrow>Platform analytics</Eyebrow>
        <h1 className="mt-3 font-(family-name:--font-unbounded) text-[32px] font-bold leading-tight text-[var(--color-ink)]">
          How Provah is doing
        </h1>

        <div className="mt-8 grid grid-cols-2 gap-4 sm:grid-cols-4">
          <StatCard value={students} label="Students" />
          <StatCard value={professionals} label="Professionals" />
          <StatCard value={`${approvalRate}%`} label="Approval rate" />
          <StatCard value={pending} label="Awaiting review" />
        </div>

        <Card className="mt-8 p-6 sm:p-8" shadow="dark">
          <h2 className="font-(family-name:--font-space-mono) text-xs font-bold uppercase tracking-[0.05em] text-black/40">
            Signups by week
          </h2>
          <div className="mt-6 flex h-48 items-end gap-4">
            {signupsByWeek.map((w) => {
              const total = w.students + w.professionals;
              const studentHeight = (w.students / maxSignups) * 100;
              const proHeight = (w.professionals / maxSignups) * 100;
              return (
                <div key={w.label} className="flex flex-1 flex-col items-center gap-2">
                  <div className="flex h-36 w-full flex-col justify-end gap-1">
                    <div
                      className="w-full rounded-t-md bg-[var(--color-accent)]"
                      style={{ height: `${proHeight}%` }}
                      title={`${w.professionals} professionals`}
                    />
                    <div
                      className="w-full rounded-t-md bg-[var(--color-primary)]"
                      style={{ height: `${studentHeight}%` }}
                      title={`${w.students} students`}
                    />
                  </div>
                  <span className="font-(family-name:--font-space-mono) text-[10px] text-black/40">
                    {w.label}
                  </span>
                  <span className="font-(family-name:--font-space-mono) text-[10px] font-bold text-black/60">
                    {total}
                  </span>
                </div>
              );
            })}
          </div>
          <div className="mt-6 flex gap-5 font-(family-name:--font-space-mono) text-[10px] font-bold uppercase tracking-[0.03em] text-black/50">
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-[var(--color-primary)]" /> Students
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-[var(--color-accent)]" /> Professionals
            </span>
          </div>
        </Card>

        <div className="mt-6 grid gap-6 sm:grid-cols-2">
          <Card className="p-6 sm:p-8" shadow="dark">
            <h2 className="font-(family-name:--font-space-mono) text-xs font-bold uppercase tracking-[0.05em] text-black/40">
              Review turnaround
            </h2>
            <p className="mt-3 font-(family-name:--font-space-grotesk) text-2xl font-bold text-[var(--color-ink)]">
              {avgTurnaroundDays.toFixed(1)} days
            </p>
            <p className="mt-1 font-(family-name:--font-space-grotesk) text-sm text-black/50">
              Average time from submission to a published/rejected decision.
            </p>
          </Card>

          <Card className="p-6 sm:p-8" shadow="dark">
            <h2 className="font-(family-name:--font-space-mono) text-xs font-bold uppercase tracking-[0.05em] text-black/40">
              Student engagement
            </h2>
            <div className="mt-3 grid grid-cols-2 gap-4">
              <div>
                <p className="font-(family-name:--font-space-grotesk) text-2xl font-bold text-[var(--color-ink)]">
                  {totalProjects}
                </p>
                <p className="font-(family-name:--font-space-grotesk) text-xs text-black/50">Projects submitted</p>
              </div>
              <div>
                <p className="font-(family-name:--font-space-grotesk) text-2xl font-bold text-[var(--color-ink)]">
                  {publishRate}%
                </p>
                <p className="font-(family-name:--font-space-grotesk) text-xs text-black/50">Publish rate</p>
              </div>
              <div>
                <p className="font-(family-name:--font-space-grotesk) text-2xl font-bold text-[var(--color-ink)]">
                  {avgViewsPerProject}
                </p>
                <p className="font-(family-name:--font-space-grotesk) text-xs text-black/50">Avg. views/project</p>
              </div>
            </div>
          </Card>
        </div>

        <div className="mt-6 grid gap-6 sm:grid-cols-2">
          <Card className="p-6 sm:p-8" shadow="dark">
            <h2 className="font-(family-name:--font-space-mono) text-xs font-bold uppercase tracking-[0.05em] text-black/40">
              Top universities
            </h2>
            <div className="mt-4 flex flex-col gap-2">
              {topUniversities.length === 0 && (
                <p className="font-(family-name:--font-space-grotesk) text-sm text-black/50">Not enough data yet.</p>
              )}
              {topUniversities.map((u) => (
                <div key={u.label} className="flex items-center justify-between gap-3">
                  <span className="font-(family-name:--font-space-grotesk) text-sm text-[var(--color-ink)]">
                    {u.label}
                  </span>
                  <span className="font-(family-name:--font-space-mono) text-xs font-bold text-black/50">
                    {u.count}
                  </span>
                </div>
              ))}
            </div>
          </Card>

          <Card className="p-6 sm:p-8" shadow="dark">
            <h2 className="font-(family-name:--font-space-mono) text-xs font-bold uppercase tracking-[0.05em] text-black/40">
              Top fields of study
            </h2>
            <div className="mt-4 flex flex-col gap-2">
              {topFields.length === 0 && (
                <p className="font-(family-name:--font-space-grotesk) text-sm text-black/50">Not enough data yet.</p>
              )}
              {topFields.map((f) => (
                <div key={f.label} className="flex items-center justify-between gap-3">
                  <span className="font-(family-name:--font-space-grotesk) text-sm text-[var(--color-ink)]">
                    {f.label}
                  </span>
                  <span className="font-(family-name:--font-space-mono) text-xs font-bold text-black/50">
                    {f.count}
                  </span>
                </div>
              ))}
            </div>
          </Card>
        </div>
      </main>
    </div>
  );
}

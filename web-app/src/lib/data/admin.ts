import "server-only";
import { createClient } from "@/lib/supabase/server";

export type AuditLogEntry = {
  id: string;
  adminName: string;
  action: string;
  targetType: string;
  targetId: string | null;
  detail: string | null;
  createdAt: string;
};

export const AUDIT_LOG_PAGE_SIZE = 50;

export async function getAuditLog(opts?: { limit?: number; offset?: number }): Promise<AuditLogEntry[]> {
  const supabase = await createClient();
  const limit = opts?.limit ?? AUDIT_LOG_PAGE_SIZE;
  const offset = opts?.offset ?? 0;

  const { data, error } = await supabase
    .from("admin_audit_log")
    .select("id, action, target_type, target_id, detail, created_at, admin:admin_id ( name )")
    .order("created_at", { ascending: false })
    .range(offset, offset + limit - 1);

  if (error || !data) return [];

  return data.map((row) => ({
    id: row.id,
    adminName: row.admin?.name ?? "Deleted admin",
    action: row.action,
    targetType: row.target_type,
    targetId: row.target_id,
    detail: row.detail,
    createdAt: row.created_at,
  }));
}

export type AdminUser = {
  id: string;
  role: "student" | "professional" | "admin";
  name: string;
  email: string;
  detail: string;
  verified: boolean;
  status: "active" | "suspended";
  createdAt: string;
  lastSeenAt: string | null;
};

export const ADMIN_USERS_PAGE_SIZE = 50;

export async function getAllUsersForAdmin(opts?: {
  limit?: number;
  offset?: number;
  search?: string;
}): Promise<AdminUser[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("admin_list_profiles", {
    p_limit: opts?.limit,
    p_offset: opts?.offset ?? 0,
    p_search: opts?.search || undefined,
  });
  if (error || !data) return [];

  return data
    .filter((row) => row.role !== "admin")
    .map((row) => ({
      id: row.id,
      role: row.role as AdminUser["role"],
      name: row.name,
      email: row.email,
      detail:
        row.role === "student"
          ? [row.university, row.field_of_study].filter(Boolean).join(" · ")
          : [row.title, row.company].filter(Boolean).join(" at "),
      verified: row.verified,
      status: row.suspended ? "suspended" : "active",
      createdAt: row.created_at,
      lastSeenAt: row.last_seen_at,
    }));
}

export async function getPendingProfessionals(): Promise<AdminUser[]> {
  const users = await getAllUsersForAdmin();
  return users.filter((u) => u.role === "professional" && !u.verified);
}

export type AdminUserDetail = {
  bio: string;
  linkedinUrl: string | null;
  portfolioUrl: string | null;
  projects: { id: string; title: string; status: string; views: number; createdAt: string }[];
  reportsAgainst: { id: string; reason: string; reporterName: string; createdAt: string }[];
  auditEntries: AuditLogEntry[];
};

// The caller already has the AdminUser row in hand (it's what was clicked
// in the list) — this only fetches what that row doesn't carry: bio/links,
// their own projects if they're a student, reports filed against them, and
// any audit-log entries that name them as the target.
export async function getAdminUserDetail(userId: string, role: AdminUser["role"]): Promise<AdminUserDetail> {
  const supabase = await createClient();

  const [profileExtra, { data: reports }, auditEntries] = await Promise.all([
    supabase.from("profiles").select("bio, linkedin_url, portfolio_url").eq("id", userId).maybeSingle(),
    supabase
      .from("profile_reports")
      .select("id, reason, created_at, reporter:profiles!profile_reports_reporter_id_fkey(name)")
      .eq("reported_id", userId)
      .order("created_at", { ascending: false }),
    getAuditLog({ limit: 500 }).then((entries) => entries.filter((e) => e.targetId === userId)),
  ]);

  let projects: AdminUserDetail["projects"] = [];
  if (role === "student") {
    const { data: projectRows } = await supabase
      .from("projects")
      .select("id, title, status, views, created_at")
      .eq("student_id", userId)
      .order("created_at", { ascending: false });
    projects = (projectRows ?? []).map((p) => ({
      id: p.id,
      title: p.title,
      status: p.status,
      views: p.views,
      createdAt: p.created_at,
    }));
  }

  return {
    bio: profileExtra.data?.bio ?? "",
    linkedinUrl: profileExtra.data?.linkedin_url ?? null,
    portfolioUrl: profileExtra.data?.portfolio_url ?? null,
    projects,
    reportsAgainst: (reports ?? []).map((r) => ({
      id: r.id,
      reason: r.reason,
      reporterName: r.reporter?.name ?? "Unknown",
      createdAt: r.created_at,
    })),
    auditEntries,
  };
}

export type ProjectReport = {
  id: string;
  projectId: string;
  projectTitle: string;
  reporterId: string;
  reporterName: string;
  reason: string;
  createdAt: string;
};

export async function getOpenProjectReports(): Promise<ProjectReport[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("project_reports")
    .select(
      "id, reason, created_at, project_id, reporter_id, projects(title), profiles!project_reports_reporter_id_fkey(name)",
    )
    .eq("status", "open")
    .order("created_at", { ascending: false });

  if (error || !data) return [];

  return data.map((row) => ({
    id: row.id,
    projectId: row.project_id,
    projectTitle: row.projects?.title ?? "Deleted project",
    reporterId: row.reporter_id,
    reporterName: row.profiles?.name ?? "Unknown",
    reason: row.reason,
    createdAt: row.created_at,
  }));
}

export type ProfileReport = {
  id: string;
  reportedId: string;
  reportedName: string;
  reporterId: string;
  reporterName: string;
  reason: string;
  createdAt: string;
};

export async function getOpenProfileReports(): Promise<ProfileReport[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("profile_reports")
    .select(
      "id, reason, created_at, reported_id, reporter_id, reported:profiles!profile_reports_reported_id_fkey(name), reporter:profiles!profile_reports_reporter_id_fkey(name)",
    )
    .eq("status", "open")
    .order("created_at", { ascending: false });

  if (error || !data) return [];

  return data.map((row) => ({
    id: row.id,
    reportedId: row.reported_id,
    reportedName: row.reported?.name ?? "Deleted account",
    reporterId: row.reporter_id,
    reporterName: row.reporter?.name ?? "Unknown",
    reason: row.reason,
    createdAt: row.created_at,
  }));
}

export async function getAdminAnalytics() {
  const supabase = await createClient();

  const [{ data: profiles }, { data: projects }] = await Promise.all([
    supabase.from("profiles").select("role, created_at, university, field_of_study"),
    supabase.from("projects").select("status, created_at, updated_at, views, university, field"),
  ]);

  const students = (profiles ?? []).filter((p) => p.role === "student").length;
  const professionals = (profiles ?? []).filter((p) => p.role === "professional").length;
  const published = (projects ?? []).filter((p) => p.status === "published").length;
  const rejected = (projects ?? []).filter((p) => p.status === "rejected").length;
  const pending = (projects ?? []).filter((p) => p.status === "pending_review").length;
  const decided = published + rejected;
  const approvalRate = decided > 0 ? Math.round((published / decided) * 100) : 0;

  const decidedProjects = (projects ?? []).filter((p) => p.status === "published" || p.status === "rejected");
  const avgTurnaroundDays =
    decidedProjects.length > 0
      ? decidedProjects.reduce((sum, p) => {
          const days =
            (new Date(p.updated_at).getTime() - new Date(p.created_at).getTime()) / 86_400_000;
          return sum + days;
        }, 0) / decidedProjects.length
      : 0;

  const weeks: { label: string; students: number; professionals: number }[] = [];
  const now = new Date();
  for (let i = 5; i >= 0; i--) {
    const weekStart = new Date(now);
    weekStart.setDate(now.getDate() - i * 7 - 6);
    const weekEnd = new Date(now);
    weekEnd.setDate(now.getDate() - i * 7);

    const inWeek = (p: { created_at: string }) => {
      const d = new Date(p.created_at);
      return d >= weekStart && d <= weekEnd;
    };

    weeks.push({
      label: `W${6 - i}`,
      students: (profiles ?? []).filter((p) => p.role === "student" && inWeek(p)).length,
      professionals: (profiles ?? []).filter((p) => p.role === "professional" && inWeek(p)).length,
    });
  }

  const totalProjects = (projects ?? []).length;
  const publishRate = totalProjects > 0 ? Math.round((published / totalProjects) * 100) : 0;
  const publishedProjects = (projects ?? []).filter((p) => p.status === "published");
  const avgViewsPerProject =
    publishedProjects.length > 0
      ? Math.round(
          publishedProjects.reduce((sum, p) => sum + (p.views ?? 0), 0) / publishedProjects.length,
        )
      : 0;

  const countBy = (values: (string | null)[]) => {
    const counts = new Map<string, number>();
    for (const value of values) {
      if (!value) continue;
      counts.set(value, (counts.get(value) ?? 0) + 1);
    }
    return Array.from(counts.entries())
      .map(([label, count]) => ({ label, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 5);
  };

  const students_ = (profiles ?? []).filter((p) => p.role === "student");
  const topUniversities = countBy(students_.map((s) => s.university));
  const topFields = countBy(students_.map((s) => s.field_of_study));

  return {
    students,
    professionals,
    approvalRate,
    pending,
    avgTurnaroundDays,
    signupsByWeek: weeks,
    totalProjects,
    publishRate,
    avgViewsPerProject,
    topUniversities,
    topFields,
  };
}

export type AnalyticsRangeKey = "today" | "yesterday" | "week" | "custom";

export type AnalyticsRange = {
  key: AnalyticsRangeKey;
  start: Date;
  end: Date;
  label: string;
};

function formatRangeDate(d: Date): string {
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

// Turns the admin's filter choice (today/yesterday/week/a custom pair of
// dates) into a concrete [start, end) window + a label for the UI and for
// the insight sentences below. Falls back to "week" for anything missing
// or unparseable, so a bad/old query string never breaks the page.
export function resolveAnalyticsRange(params: { range?: string; from?: string; to?: string }): AnalyticsRange {
  const now = new Date();
  const todayStart = new Date(now);
  todayStart.setHours(0, 0, 0, 0);

  if (params.range === "today") {
    return { key: "today", start: todayStart, end: now, label: "Today" };
  }

  if (params.range === "yesterday") {
    const start = new Date(todayStart);
    start.setDate(start.getDate() - 1);
    return { key: "yesterday", start, end: todayStart, label: "Yesterday" };
  }

  if (params.range === "custom" && params.from) {
    const start = new Date(`${params.from}T00:00:00`);
    const toStr = params.to || params.from;
    const end = new Date(`${toStr}T23:59:59.999`);
    if (!Number.isNaN(start.getTime()) && !Number.isNaN(end.getTime()) && start <= end) {
      const label = toStr === params.from ? formatRangeDate(start) : `${formatRangeDate(start)} – ${formatRangeDate(end)}`;
      return { key: "custom", start, end, label };
    }
  }

  const weekStart = new Date(todayStart);
  weekStart.setDate(weekStart.getDate() - 6);
  return { key: "week", start: weekStart, end: now, label: "Last 7 days" };
}

function buildBuckets(start: Date, end: Date): { label: string; start: Date; end: Date }[] {
  const totalMs = end.getTime() - start.getTime();
  const hourly = totalMs <= 36 * 60 * 60 * 1000;
  const buckets: { label: string; start: Date; end: Date }[] = [];

  if (hourly) {
    const cursor = new Date(start);
    cursor.setMinutes(0, 0, 0);
    while (cursor < end) {
      const bucketStart = new Date(cursor);
      const bucketEnd = new Date(cursor);
      bucketEnd.setHours(bucketEnd.getHours() + 1);
      buckets.push({
        label: bucketStart.toLocaleTimeString("en-US", { hour: "numeric" }).replace(/\s/g, "").toLowerCase(),
        start: bucketStart,
        end: bucketEnd,
      });
      cursor.setHours(cursor.getHours() + 1);
    }
  } else {
    const totalDays = Math.ceil(totalMs / (24 * 60 * 60 * 1000));
    const cursor = new Date(start);
    cursor.setHours(0, 0, 0, 0);
    while (cursor < end) {
      const bucketStart = new Date(cursor);
      const bucketEnd = new Date(cursor);
      bucketEnd.setDate(bucketEnd.getDate() + 1);
      buckets.push({
        label:
          totalDays <= 9
            ? bucketStart.toLocaleDateString("en-US", { weekday: "short" })
            : formatRangeDate(bucketStart),
        start: bucketStart,
        end: bucketEnd,
      });
      cursor.setDate(cursor.getDate() + 1);
    }
  }

  return buckets;
}

function hostnameOf(referrer: string): string {
  try {
    return new URL(referrer).hostname.replace(/^www\./, "");
  } catch {
    return referrer;
  }
}

function countBy<T>(values: T[], key: (v: T) => string | null, limit = 5) {
  const counts = new Map<string, number>();
  for (const v of values) {
    const k = key(v);
    if (!k) continue;
    counts.set(k, (counts.get(k) ?? 0) + 1);
  }
  return Array.from(counts.entries())
    .map(([label, count]) => ({ label, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, limit);
}

export async function getWebsiteAnalytics(range: AnalyticsRange) {
  const supabase = await createClient();
  const { start, end } = range;

  const [{ data: sessions }, { data: pageviews }, { data: clicks }] = await Promise.all([
    supabase
      .from("analytics_sessions")
      .select("id, first_seen_at, landing_path, referrer")
      .gte("first_seen_at", start.toISOString())
      .lt("first_seen_at", end.toISOString()),
    supabase
      .from("analytics_pageviews")
      .select("session_id, path, entered_at, duration_ms")
      .gte("entered_at", start.toISOString())
      .lt("entered_at", end.toISOString())
      .order("entered_at", { ascending: true }),
    supabase
      .from("analytics_clicks")
      .select("path, label, created_at")
      .gte("created_at", start.toISOString())
      .lt("created_at", end.toISOString()),
  ]);

  const sessionRows = sessions ?? [];
  const pageviewRows = pageviews ?? [];
  const clickRows = clicks ?? [];

  const totalSessions = sessionRows.length;
  const totalPageviews = pageviewRows.length;
  const avgPagesPerSession = totalSessions > 0 ? totalPageviews / totalSessions : 0;

  const buckets = buildBuckets(start, end);
  const bucketGranularity: "hour" | "day" = buckets.length > 0 && end.getTime() - start.getTime() <= 36 * 60 * 60 * 1000 ? "hour" : "day";
  const sessionsByBucket = buckets.map((b) => ({
    label: b.label,
    count: sessionRows.filter((s) => {
      const d = new Date(s.first_seen_at);
      return d >= b.start && d < b.end;
    }).length,
  }));

  // Views + average time-on-page per path.
  const pathStats = new Map<string, { views: number; totalDuration: number; durationCount: number }>();
  for (const pv of pageviewRows) {
    const entry = pathStats.get(pv.path) ?? { views: 0, totalDuration: 0, durationCount: 0 };
    entry.views += 1;
    if (typeof pv.duration_ms === "number" && pv.duration_ms > 0) {
      entry.totalDuration += pv.duration_ms;
      entry.durationCount += 1;
    }
    pathStats.set(pv.path, entry);
  }
  const topPages = Array.from(pathStats.entries())
    .map(([path, s]) => ({
      path,
      views: s.views,
      avgDurationSec: s.durationCount > 0 ? Math.round(s.totalDuration / s.durationCount / 1000) : 0,
    }))
    .sort((a, b) => b.views - a.views)
    .slice(0, 8);

  // Session-scoped path sequences, for bounce rate + navigation flow.
  const sequenceBySession = new Map<string, string[]>();
  for (const pv of pageviewRows) {
    const seq = sequenceBySession.get(pv.session_id) ?? [];
    seq.push(pv.path);
    sequenceBySession.set(pv.session_id, seq);
  }
  const sessionsWithOnePage = Array.from(sequenceBySession.values()).filter((seq) => seq.length <= 1).length;
  const bounceRate =
    sequenceBySession.size > 0 ? Math.round((sessionsWithOnePage / sequenceBySession.size) * 100) : 0;

  const transitions = new Map<string, { from: string; to: string; count: number }>();
  for (const seq of sequenceBySession.values()) {
    for (let i = 0; i < seq.length - 1; i++) {
      const from = seq[i];
      const to = seq[i + 1];
      if (from === to) continue;
      const key = `${from} -> ${to}`;
      const entry = transitions.get(key) ?? { from, to, count: 0 };
      entry.count += 1;
      transitions.set(key, entry);
    }
  }
  const topNextPages = Array.from(transitions.values())
    .sort((a, b) => b.count - a.count)
    .slice(0, 6);

  const topLandingPages = countBy(sessionRows, (s) => s.landing_path, 5);
  const topReferrers = countBy(sessionRows, (s) => (s.referrer ? hostnameOf(s.referrer) : null), 5);
  const directSessions = sessionRows.filter((s) => !s.referrer).length;
  const directRate = totalSessions > 0 ? Math.round((directSessions / totalSessions) * 100) : 0;

  const clickCounts = new Map<string, { label: string; path: string; count: number }>();
  for (const c of clickRows) {
    const key = `${c.path}::${c.label}`;
    const entry = clickCounts.get(key) ?? { label: c.label, path: c.path, count: 0 };
    entry.count += 1;
    clickCounts.set(key, entry);
  }
  const topClicks = Array.from(clickCounts.values())
    .sort((a, b) => b.count - a.count)
    .slice(0, 8);

  const insights: { title: string; detail: string }[] = [];

  if (totalSessions >= 5) {
    if (bounceRate >= 50) {
      insights.push({
        title: "Most visitors leave after one page",
        detail: `${bounceRate}% of visits in the selected period view only a single page before leaving — the entry page may not be giving them a reason to explore further.`,
      });
    } else if (bounceRate <= 20) {
      insights.push({
        title: "Visitors are exploring the site",
        detail: `Only ${bounceRate}% of visits end after a single page — most people who arrive go on to view more of the site.`,
      });
    }

    if (topLandingPages.length > 0) {
      const top = topLandingPages[0];
      const share = Math.round((top.count / totalSessions) * 100);
      insights.push({
        title: "Main entry point",
        detail: `${share}% of visits land first on ${top.label}, making it the de facto front door to Provah.`,
      });
    }

    if (topNextPages.length > 0) {
      const top = topNextPages[0];
      insights.push({
        title: "Most common next step",
        detail: `After visiting ${top.from}, people most often go to ${top.to} (${top.count} times in the selected period).`,
      });
    }

    const pagesWithMeaningfulTraffic = topPages.filter((p) => p.views >= 3 && p.avgDurationSec > 0);
    if (pagesWithMeaningfulTraffic.length > 0) {
      const mostEngaging = [...pagesWithMeaningfulTraffic].sort((a, b) => b.avgDurationSec - a.avgDurationSec)[0];
      insights.push({
        title: "Most engaging page",
        detail: `Visitors spend the most time on ${mostEngaging.path} (${mostEngaging.avgDurationSec}s on average) — a sign the content there holds attention.`,
      });
      if (pagesWithMeaningfulTraffic.length > 1) {
        const leastEngaging = [...pagesWithMeaningfulTraffic].sort(
          (a, b) => a.avgDurationSec - b.avgDurationSec,
        )[0];
        if (leastEngaging.path !== mostEngaging.path) {
          insights.push({
            title: "Shortest average visit",
            detail: `${leastEngaging.path} has the shortest average time spent (${leastEngaging.avgDurationSec}s) among pages with meaningful traffic — worth checking whether that's quick-to-scan content or an early drop-off.`,
          });
        }
      }
    }

    if (topClicks.length > 0) {
      const top = topClicks[0];
      insights.push({
        title: "Most-clicked element",
        detail: `"${top.label}" on ${top.path} is the most-clicked element site-wide, with ${top.count} clicks in the selected period.`,
      });
    }

    if (directRate >= 60) {
      insights.push({
        title: "Traffic is mostly direct",
        detail: `${directRate}% of visits arrive with no referrer (typed URL, bookmark, or app link) — external links and search aren't driving much traffic yet.`,
      });
    } else if (topReferrers.length > 0) {
      const top = topReferrers[0];
      insights.push({
        title: "Top traffic source",
        detail: `${top.label} is the biggest external source of traffic, sending ${top.count} visits in the selected period.`,
      });
    }
  }

  return {
    range,
    totalSessions,
    totalPageviews,
    avgPagesPerSession,
    bounceRate,
    bucketGranularity,
    sessionsByBucket,
    topPages,
    topLandingPages,
    topNextPages,
    topReferrers,
    directRate,
    topClicks,
    insights,
  };
}

export async function getAdminDashboardSummary() {
  const supabase = await createClient();
  const now = new Date();
  const todayStart = new Date(now);
  todayStart.setHours(0, 0, 0, 0);
  const weekStart = new Date(now);
  weekStart.setDate(now.getDate() - 7);

  const [{ data: profiles }, { count: pendingProjectsCount }, openProjectReports, openProfileReports, pendingPros] =
    await Promise.all([
      supabase.from("profiles").select("role, created_at, suspended"),
      supabase.from("projects").select("id", { count: "exact", head: true }).eq("status", "pending_review"),
      getOpenProjectReports(),
      getOpenProfileReports(),
      getPendingProfessionals(),
    ]);

  const signupsToday = (profiles ?? []).filter((p) => new Date(p.created_at) >= todayStart).length;
  const signupsThisWeek = (profiles ?? []).filter((p) => new Date(p.created_at) >= weekStart).length;
  const activeUsers = (profiles ?? []).filter((p) => !p.suspended).length;
  const openReportsCount = openProjectReports.length + openProfileReports.length;

  return {
    signupsToday,
    signupsThisWeek,
    activeUsers,
    pendingProjectsCount: pendingProjectsCount ?? 0,
    pendingProfessionalsCount: pendingPros.length,
    openReportsCount,
    needsAttention: [
      ...(pendingPros.length > 0
        ? [
            {
              label: `${pendingPros.length} professional${pendingPros.length === 1 ? "" : "s"} awaiting verification`,
              href: "/admin/professionals",
            },
          ]
        : []),
      ...((pendingProjectsCount ?? 0) > 0
        ? [
            {
              label: `${pendingProjectsCount} project${pendingProjectsCount === 1 ? "" : "s"} awaiting review`,
              href: "/admin/review-queue",
            },
          ]
        : []),
      ...(openReportsCount > 0
        ? [
            {
              label: `${openReportsCount} open report${openReportsCount === 1 ? "" : "s"} need a decision`,
              href: "/admin/reports",
            },
          ]
        : []),
    ],
  };
}

export type AdminSearchResult = {
  type: "user" | "project";
  id: string;
  title: string;
  subtitle: string;
  href: string;
};

export async function searchAdmin(query: string): Promise<AdminSearchResult[]> {
  const q = query.trim();
  if (q.length < 2) return [];
  const supabase = await createClient();

  const [{ data: users }, { data: projects }] = await Promise.all([
    supabase.rpc("admin_list_profiles", { p_limit: 8, p_offset: 0, p_search: q }),
    supabase.from("projects").select("id, title, status").ilike("title", `%${q}%`).limit(8),
  ]);

  const userResults: AdminSearchResult[] = (users ?? [])
    .filter((u) => u.role !== "admin")
    .map((u) => ({
      type: "user" as const,
      id: u.id,
      title: u.name,
      subtitle: `${u.role} · ${u.email}`,
      href: u.role === "professional" ? "/admin/professionals" : "/admin/users",
    }));

  const projectResults: AdminSearchResult[] = (projects ?? []).map((p) => ({
    type: "project" as const,
    id: p.id,
    title: p.title,
    subtitle: `Project · ${p.status}`,
    href: `/projects/${p.id}`,
  }));

  return [...userResults, ...projectResults];
}

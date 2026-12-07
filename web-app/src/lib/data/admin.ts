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

"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { requireRole } from "@/lib/auth";
import {
  getAllUsersForAdmin,
  ADMIN_USERS_PAGE_SIZE,
  getAuditLog,
  AUDIT_LOG_PAGE_SIZE,
  getAdminUserDetail,
  searchAdmin,
  type AdminUser,
} from "@/lib/data/admin";
import { logAdminAction } from "@/lib/auditLog";
import { awardBadge } from "@/lib/badges";

export async function loadMoreAdminUsers(offset: number) {
  await requireRole("admin");
  return getAllUsersForAdmin({ limit: ADMIN_USERS_PAGE_SIZE, offset });
}

export async function searchAdminUsers(query: string) {
  await requireRole("admin");
  if (!query.trim()) return getAllUsersForAdmin({ limit: ADMIN_USERS_PAGE_SIZE });
  return getAllUsersForAdmin({ limit: ADMIN_USERS_PAGE_SIZE, search: query });
}

export async function loadAdminUserDetail(userId: string, role: AdminUser["role"]) {
  await requireRole("admin");
  return getAdminUserDetail(userId, role);
}

export async function searchAdminGlobal(query: string) {
  await requireRole("admin");
  return searchAdmin(query);
}

export async function changeUserRole(userId: string, newRole: "student" | "professional" | "admin") {
  const admin = await requireRole("admin");
  const supabase = await createClient();

  const { data: target } = await supabase.from("profiles").select("role").eq("id", userId).single();
  if (!target) throw new Error("User not found");

  if (target.role === "admin" && newRole !== "admin") {
    const { count } = await supabase
      .from("profiles")
      .select("id", { count: "exact", head: true })
      .eq("role", "admin");
    if ((count ?? 0) <= 1) {
      throw new Error("Can't remove the last remaining admin.");
    }
  }

  await supabase.from("profiles").update({ role: newRole }).eq("id", userId);
  await logAdminAction(supabase, admin.id, "change_role", "user", userId, `→ ${newRole}`);
  revalidatePath("/admin/users");
  revalidatePath("/admin/professionals");
}

export async function loadMoreAuditLog(offset: number) {
  await requireRole("admin");
  return getAuditLog({ limit: AUDIT_LOG_PAGE_SIZE, offset });
}

export async function toggleUserSuspension(userId: string, suspend: boolean) {
  const admin = await requireRole("admin");
  const supabase = await createClient();
  await supabase.from("profiles").update({ suspended: suspend }).eq("id", userId);
  await logAdminAction(supabase, admin.id, suspend ? "suspend_user" : "reactivate_user", "user", userId);
  revalidatePath("/admin/users");
}

export async function bulkSetUserSuspension(userIds: string[], suspend: boolean) {
  const admin = await requireRole("admin");
  const supabase = await createClient();
  await supabase.from("profiles").update({ suspended: suspend }).in("id", userIds);
  for (const userId of userIds) {
    await logAdminAction(
      supabase,
      admin.id,
      suspend ? "suspend_user" : "reactivate_user",
      "user",
      userId,
      "bulk action",
    );
  }
  revalidatePath("/admin/users");
}

export async function resolveProjectReport(reportId: string, outcome: "resolved" | "dismissed") {
  const admin = await requireRole("admin");
  const supabase = await createClient();
  await supabase
    .from("project_reports")
    .update({ status: outcome, resolved_at: new Date().toISOString() })
    .eq("id", reportId);
  await logAdminAction(supabase, admin.id, `${outcome}_project_report`, "project_report", reportId);
  revalidatePath("/admin/reports");
}

export async function resolveProfileReport(reportId: string, outcome: "resolved" | "dismissed") {
  const admin = await requireRole("admin");
  const supabase = await createClient();
  await supabase
    .from("profile_reports")
    .update({ status: outcome, resolved_at: new Date().toISOString() })
    .eq("id", reportId);
  await logAdminAction(supabase, admin.id, `${outcome}_profile_report`, "profile_report", reportId);
  revalidatePath("/admin/reports");
}

export async function decideProfessionalVerification(userId: string, approve: boolean) {
  const admin = await requireRole("admin");
  const supabase = await createClient();

  if (approve) {
    await supabase.from("profiles").update({ verified: true }).eq("id", userId);
    await awardBadge(supabase, userId, "verified_pro");
  } else {
    await supabase.from("profiles").update({ suspended: true }).eq("id", userId);
  }
  await logAdminAction(
    supabase,
    admin.id,
    approve ? "verify_professional" : "decline_professional",
    "user",
    userId,
  );
  revalidatePath("/admin/professionals");
}

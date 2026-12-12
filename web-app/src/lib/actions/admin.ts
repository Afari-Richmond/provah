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
import { createAdminClient } from "@/lib/supabase/admin";
import { notifyAdminAccountInvited, notifyProjectReminder } from "@/lib/notifications/email";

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

// Re-checks role and project count server-side rather than trusting the
// modal's own gating (which only hides the button) — same defensive
// pattern as changeUserRole's last-admin check above.
export async function sendProjectSubmissionReminder(userId: string) {
  const admin = await requireRole("admin");
  const supabase = await createClient();

  const { data: target } = await supabase.from("profiles").select("role").eq("id", userId).single();
  if (!target || target.role !== "student") {
    throw new Error("Reminders can only be sent to students.");
  }

  const { count } = await supabase
    .from("projects")
    .select("id", { count: "exact", head: true })
    .eq("student_id", userId);
  if ((count ?? 0) > 0) {
    throw new Error("This student has already submitted a project.");
  }

  await notifyProjectReminder(userId);
  await logAdminAction(supabase, admin.id, "send_project_reminder", "user", userId);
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
    await awardBadge(userId, "verified_pro");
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

const APP_URL = "https://app.provah.live";

export type CreateUserState = { error: string | null; createdEmail: string | null };

// Admin-only account provisioning — there's no public signup option for the
// "admin" role, so this is the only way to add another admin. Uses
// generateLink (which creates the auth user but sends nothing itself)
// rather than Supabase's own invite-email flow, so the invite goes out
// through our own branded Resend email instead of Supabase's default one.
export async function createUserByAdmin(
  _prev: CreateUserState,
  formData: FormData,
): Promise<CreateUserState> {
  const admin = await requireRole("admin");

  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const name = String(formData.get("name") ?? "").trim();
  const role = String(formData.get("role") ?? "admin");

  if (!email || !name) return { error: "Name and email are required.", createdEmail: null };
  if (role !== "admin" && role !== "professional" && role !== "student") {
    return { error: "Invalid role.", createdEmail: null };
  }

  const adminClient = createAdminClient();
  const { data, error } = await adminClient.auth.admin.generateLink({
    type: "invite",
    email,
    options: {
      data: { role, name },
      redirectTo: `${APP_URL}/auth/confirm?next=/auth/reset-password`,
    },
  });

  if (error || !data.user) {
    return {
      error: error?.message.includes("already been registered")
        ? "An account with that email already exists."
        : (error?.message ?? "Failed to create account."),
      createdEmail: null,
    };
  }

  await notifyAdminAccountInvited(email, name, data.properties.action_link);

  const supabase = await createClient();
  await logAdminAction(supabase, admin.id, "create_user", "user", data.user.id, `role=${role}`);
  revalidatePath("/admin/users");

  return { error: null, createdEmail: email };
}

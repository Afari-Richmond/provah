"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { requireProfile, requireRole } from "@/lib/auth";
import { getPublishedProjects, PUBLISHED_PROJECTS_PAGE_SIZE } from "@/lib/data/projects";
import { logAdminAction } from "@/lib/auditLog";
import { awardBadge } from "@/lib/badges";
import { notifyProjectDecision } from "@/lib/notifications/email";
import { isBlockedEitherWay } from "@/lib/data/blocks";
import type { ProjectField } from "@/lib/types";
import { safeErrorMessage } from "@/lib/safeError";

export async function loadMoreProjects(offset: number) {
  return getPublishedProjects({ limit: PUBLISHED_PROJECTS_PAGE_SIZE, offset });
}

type ProjectFormInput = {
  title: string;
  field: ProjectField;
  problem: string;
  solution: string;
  longDescription?: string;
  techStack: string[];
  team: string[];
  githubUrl?: string;
  demoUrl?: string;
  thesisUrl?: string;
  thesisFileUrl?: string | null;
  imageUrl?: string | null;
  submitForReview?: boolean;
};

// uploadToBucket() always returns a public URL under the caller's own
// folder in "project-media" — reject anything else so a thesis file URL
// can't be forged to point at someone else's upload (same reasoning as
// updateAvatarUrl's check in lib/actions/profile.ts).
function assertOwnProjectMediaUrl(url: string | null | undefined, studentId: string) {
  if (!url) return;
  const expectedPrefix = `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/project-media/${studentId}/`;
  if (!url.startsWith(expectedPrefix)) {
    throw new Error("Invalid thesis file URL");
  }
}

async function upsertTeamMembers(
  supabase: Awaited<ReturnType<typeof createClient>>,
  projectId: string,
  names: string[],
) {
  await supabase.from("project_team_members").delete().eq("project_id", projectId);
  if (names.length === 0) return;
  await supabase
    .from("project_team_members")
    .insert(names.map((name) => ({ project_id: projectId, name })));
}

export async function createProject(input: ProjectFormInput) {
  const profile = await requireRole("student");
  const supabase = await createClient();
  assertOwnProjectMediaUrl(input.thesisFileUrl, profile.id);

  const { data, error } = await supabase
    .from("projects")
    .insert({
      student_id: profile.id,
      title: input.title,
      field: input.field,
      problem: input.problem,
      solution: input.solution,
      long_description: input.longDescription || null,
      tech_stack: input.techStack,
      github_url: input.githubUrl || null,
      demo_url: input.demoUrl || null,
      thesis_url: input.thesisUrl || null,
      thesis_file_url: input.thesisFileUrl || null,
      image_url: input.imageUrl || null,
      university: profile.university ?? null,
      status: input.submitForReview ? "pending_review" : "draft",
    })
    .select("id")
    .single();

  if (error || !data) throw new Error(error?.message ? safeErrorMessage(error.message) : "Failed to create project");

  await upsertTeamMembers(supabase, data.id, input.team);
  revalidatePath("/dashboard");
  redirect("/dashboard");
}

export async function updateProject(projectId: string, input: ProjectFormInput) {
  const profile = await requireProfile();
  const supabase = await createClient();

  const { data: existing } = await supabase
    .from("projects")
    .select("student_id, status")
    .eq("id", projectId)
    .single();

  if (!existing || existing.student_id !== profile.id) {
    throw new Error("You can only edit your own projects");
  }
  assertOwnProjectMediaUrl(input.thesisFileUrl, profile.id);

  const nextStatus = existing.status === "rejected" ? "pending_review" : existing.status;

  const { error } = await supabase
    .from("projects")
    .update({
      title: input.title,
      field: input.field,
      problem: input.problem,
      solution: input.solution,
      long_description: input.longDescription || null,
      tech_stack: input.techStack,
      github_url: input.githubUrl || null,
      demo_url: input.demoUrl || null,
      thesis_url: input.thesisUrl || null,
      thesis_file_url: input.thesisFileUrl || null,
      image_url: input.imageUrl || null,
      status: nextStatus,
      rejection_reason: nextStatus === "pending_review" ? null : undefined,
      updated_at: new Date().toISOString(),
    })
    .eq("id", projectId);

  if (error) throw new Error(safeErrorMessage(error.message));

  await upsertTeamMembers(supabase, projectId, input.team);
  revalidatePath("/dashboard");
  revalidatePath(`/projects/${projectId}`);
  redirect("/dashboard");
}

export async function submitProjectForReview(projectId: string) {
  const profile = await requireProfile();
  const supabase = await createClient();

  const { error } = await supabase
    .from("projects")
    .update({ status: "pending_review", updated_at: new Date().toISOString() })
    .eq("id", projectId)
    .eq("student_id", profile.id);

  if (error) throw new Error(safeErrorMessage(error.message));
  revalidatePath("/dashboard");
}

export async function deleteProject(projectId: string) {
  const profile = await requireProfile();
  const supabase = await createClient();

  const { error } = await supabase
    .from("projects")
    .delete()
    .eq("id", projectId)
    .eq("student_id", profile.id);

  if (error) throw new Error(safeErrorMessage(error.message));
  revalidatePath("/dashboard");
  redirect("/dashboard");
}

export async function toggleBookmark(projectId: string) {
  const profile = await requireProfile();
  const supabase = await createClient();

  const { data: existing } = await supabase
    .from("bookmarks")
    .select("id")
    .eq("user_id", profile.id)
    .eq("project_id", projectId)
    .maybeSingle();

  if (existing) {
    await supabase.from("bookmarks").delete().eq("id", existing.id);
  } else {
    await supabase.from("bookmarks").insert({ user_id: profile.id, project_id: projectId });
  }

  revalidatePath("/saved");
  revalidatePath("/discover");
  revalidatePath(`/projects/${projectId}`);
}

export async function incrementProjectViews(projectId: string) {
  const supabase = await createClient();
  await supabase.rpc("increment_project_views", { p_project_id: projectId }).throwOnError();
}

export async function reportProject(projectId: string, reason: string) {
  const profile = await requireProfile();
  const supabase = await createClient();

  const { error } = await supabase.from("project_reports").insert({
    project_id: projectId,
    reporter_id: profile.id,
    reason,
  });

  if (error) throw new Error(safeErrorMessage(error.message));
  revalidatePath("/admin/reports");
}

export async function moderateProject(
  projectId: string,
  action: "approve" | "reject",
  rejectionReason?: string,
) {
  const admin = await requireRole("admin");
  const supabase = await createClient();

  const { data: project } = await supabase
    .from("projects")
    .select("student_id, title")
    .eq("id", projectId)
    .single();

  const { error } = await supabase
    .from("projects")
    .update({
      status: action === "approve" ? "published" : "rejected",
      rejection_reason: action === "reject" ? (rejectionReason ?? "") : null,
      updated_at: new Date().toISOString(),
    })
    .eq("id", projectId);

  if (error) throw new Error(safeErrorMessage(error.message));

  if (project) {
    if (action === "approve") await awardBadge(project.student_id, "first_project");
    after(() =>
      notifyProjectDecision(project.student_id, projectId, project.title, action === "approve", rejectionReason),
    );
  }

  await logAdminAction(
    supabase,
    admin.id,
    action === "approve" ? "approve_project" : "reject_project",
    "project",
    projectId,
    action === "reject" ? rejectionReason : undefined,
  );
  revalidatePath("/admin/review-queue");
  revalidatePath("/discover");
}

export async function addProjectDocument(
  projectId: string,
  input: { label: string; kind: "pdf" | "video" | "image"; url: string },
) {
  const profile = await requireProfile();
  const supabase = await createClient();

  const { data: project } = await supabase
    .from("projects")
    .select("student_id")
    .eq("id", projectId)
    .single();
  if (!project || project.student_id !== profile.id) {
    throw new Error("You can only edit your own projects");
  }

  const { data, error } = await supabase
    .from("project_documents")
    .insert({ project_id: projectId, label: input.label, kind: input.kind, url: input.url })
    .select("id")
    .single();

  if (error || !data) throw new Error(error?.message ? safeErrorMessage(error.message) : "Failed to add document");
  revalidatePath(`/projects/${projectId}`);
  revalidatePath(`/projects/${projectId}/edit`);
  return { id: data.id };
}

export async function deleteProjectDocument(documentId: string, projectId: string) {
  const profile = await requireProfile();
  const supabase = await createClient();

  const { data: project } = await supabase
    .from("projects")
    .select("student_id")
    .eq("id", projectId)
    .single();
  if (!project || project.student_id !== profile.id) {
    throw new Error("You can only edit your own projects");
  }

  const { error } = await supabase.from("project_documents").delete().eq("id", documentId);
  if (error) throw new Error(safeErrorMessage(error.message));
  revalidatePath(`/projects/${projectId}`);
  revalidatePath(`/projects/${projectId}/edit`);
}

export async function addProjectComment(projectId: string, body: string) {
  const profile = await requireProfile();
  const supabase = await createClient();

  const { data: project } = await supabase
    .from("projects")
    .select("student_id")
    .eq("id", projectId)
    .single();
  if (project && (await isBlockedEitherWay(profile.id, project.student_id))) {
    throw new Error("You can't comment on this project");
  }

  const { error } = await supabase.from("project_comments").insert({
    project_id: projectId,
    author_id: profile.id,
    body,
  });

  if (error) throw new Error(safeErrorMessage(error.message));
  revalidatePath(`/projects/${projectId}`);
}

export async function deleteProjectComment(commentId: string, projectId: string) {
  const profile = await requireProfile();
  const supabase = await createClient();

  const { error } = await supabase
    .from("project_comments")
    .delete()
    .eq("id", commentId)
    .eq("author_id", profile.id);

  if (error) throw new Error(safeErrorMessage(error.message));
  revalidatePath(`/projects/${projectId}`);
}

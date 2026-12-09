"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { requireProfile } from "@/lib/auth";
import { safeErrorMessage } from "@/lib/safeError";

export async function updateStudentProfile(input: {
  name: string;
  university: string;
  fieldOfStudy: string;
  bio: string;
  skills: string[];
  linkedinUrl: string;
  portfolioUrl: string;
}) {
  const profile = await requireProfile();
  const supabase = await createClient();

  const { error } = await supabase
    .from("profiles")
    .update({
      name: input.name,
      university: input.university,
      field_of_study: input.fieldOfStudy,
      bio: input.bio,
      skills: input.skills,
      linkedin_url: input.linkedinUrl || null,
      portfolio_url: input.portfolioUrl || null,
      updated_at: new Date().toISOString(),
    })
    .eq("id", profile.id);

  if (error) throw new Error(safeErrorMessage(error.message));
  revalidatePath("/profile");
  revalidatePath(`/profile/${profile.id}`);
}

export async function updateProfessionalProfile(input: {
  name: string;
  title: string;
  company: string;
  location: string;
  bio: string;
  areasOfInterest: string[];
  skills: string[];
  linkedinUrl: string;
  portfolioUrl: string;
}) {
  const profile = await requireProfile();
  const supabase = await createClient();

  const { error } = await supabase
    .from("profiles")
    .update({
      name: input.name,
      title: input.title,
      company: input.company,
      location: input.location,
      bio: input.bio,
      areas_of_interest: input.areasOfInterest,
      skills: input.skills,
      linkedin_url: input.linkedinUrl || null,
      portfolio_url: input.portfolioUrl || null,
      updated_at: new Date().toISOString(),
    })
    .eq("id", profile.id);

  if (error) throw new Error(safeErrorMessage(error.message));
  revalidatePath("/profile");
  revalidatePath(`/profile/${profile.id}`);
}

export async function updateAvatarUrl(url: string) {
  const profile = await requireProfile();

  // uploadToBucket() always returns a public URL under the caller's own
  // folder in the "avatars" bucket — reject anything else so this can't be
  // used to set an arbitrary external image (or a URL pointing at someone
  // else's uploaded file) as a profile photo shown across the whole app.
  const expectedPrefix = `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/avatars/${profile.id}/`;
  if (!url.startsWith(expectedPrefix)) {
    throw new Error("Invalid avatar URL");
  }

  const supabase = await createClient();
  await supabase.from("profiles").update({ avatar_url: url }).eq("id", profile.id);
  revalidatePath("/profile");
}

export async function updateAvailabilityStatus(status: "open" | "busy" | "unavailable" | null) {
  const profile = await requireProfile();
  const supabase = await createClient();
  const { error } = await supabase
    .from("profiles")
    .update({ availability_status: status })
    .eq("id", profile.id);
  if (error) throw new Error(safeErrorMessage(error.message));
  revalidatePath("/profile");
  revalidatePath(`/profile/${profile.id}`);
}

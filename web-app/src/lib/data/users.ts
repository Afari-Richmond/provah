import "server-only";
import { createClient } from "@/lib/supabase/server";
import { mapProfile } from "@/lib/auth";
import type { Profile } from "@/lib/types";

export async function searchProfiles(query: string, excludeId?: string): Promise<Profile[]> {
  const q = query.trim();
  if (!q) return [];
  const supabase = await createClient();

  // `,` and `(`/`)` are PostgREST's own filter-syntax delimiters — left
  // unescaped, a crafted search string could break out of this .or() filter
  // and append extra conditions. None of those characters mean anything in
  // a legitimate name/university/company search, so stripping them is a
  // no-op for real queries and closes the injection off entirely.
  const safeQ = q.replace(/[,()]/g, "");
  if (!safeQ) return [];

  let builder = supabase
    .from("profiles")
    .select("*")
    .or(
      `name.ilike.%${safeQ}%,university.ilike.%${safeQ}%,company.ilike.%${safeQ}%,title.ilike.%${safeQ}%,field_of_study.ilike.%${safeQ}%`,
    )
    .order("name", { ascending: true })
    .limit(20);

  if (excludeId) builder = builder.neq("id", excludeId);

  const { data, error } = await builder;
  if (error || !data) return [];
  return data.map(mapProfile);
}

export async function getProfileById(id: string): Promise<Profile | null> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("profiles").select("*").eq("id", id).maybeSingle();
  if (error || !data) return null;
  return mapProfile(data);
}

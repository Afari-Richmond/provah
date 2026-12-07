import "server-only";
import { createClient } from "@/lib/supabase/server";
import { mapProfile } from "@/lib/auth";
import { getBlockedIds } from "@/lib/data/blocks";
import type { Profile, Role } from "@/lib/types";

export const PEOPLE_PAGE_SIZE = 24;

/**
 * Browsable people directory — unlike searchProfiles() (which requires a
 * query and caps at 20 for the message-compose autocomplete), this powers a
 * page you can land on with no query and page through, same shape as
 * getPublishedProjects()/loadMoreProjects() for Discover.
 */
export async function getBrowsablePeople(opts: {
  viewerId: string;
  limit: number;
  offset?: number;
  role?: Exclude<Role, "admin">;
}): Promise<Profile[]> {
  const supabase = await createClient();
  const blockedIds = await getBlockedIds(opts.viewerId);

  let query = supabase
    .from("profiles")
    .select("*")
    .neq("id", opts.viewerId)
    .in("role", opts.role ? [opts.role] : ["student", "professional"])
    .order("created_at", { ascending: false });

  if (blockedIds.length > 0) query = query.not("id", "in", `(${blockedIds.join(",")})`);

  const offset = opts.offset ?? 0;
  query = query.range(offset, offset + opts.limit - 1);

  const { data, error } = await query;
  if (error || !data) return [];
  return data.map(mapProfile);
}

/** Role counts + the university/company lists for the People page's filter sidebar. */
export async function getPeopleFilterFacets(viewerId: string): Promise<{
  roleCounts: Record<string, number>;
  universities: string[];
  companies: string[];
}> {
  const supabase = await createClient();
  const blockedIds = await getBlockedIds(viewerId);

  let query = supabase
    .from("profiles")
    .select("role, university, company")
    .neq("id", viewerId)
    .in("role", ["student", "professional"]);
  if (blockedIds.length > 0) query = query.not("id", "in", `(${blockedIds.join(",")})`);

  const { data, error } = await query;
  if (error || !data) return { roleCounts: {}, universities: [], companies: [] };

  const roleCounts: Record<string, number> = {};
  const universitySet = new Set<string>();
  const companySet = new Set<string>();
  for (const row of data) {
    roleCounts[row.role] = (roleCounts[row.role] ?? 0) + 1;
    if (row.university) universitySet.add(row.university);
    if (row.company) companySet.add(row.company);
  }

  return {
    roleCounts,
    universities: Array.from(universitySet).sort(),
    companies: Array.from(companySet).sort(),
  };
}

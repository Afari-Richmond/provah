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

export type PersonRecommendation = Profile & { mutualCount: number };

/**
 * "People you may know" — scored by mutual connections, shared
 * university/field (students), and a small bonus for the complementary
 * role (students see more professionals ranked up, and vice versa). Scale
 * here is small enough that pulling the whole accepted-connections table
 * once and intersecting in memory is simpler and cheaper than N+1 queries
 * or expressing the intersection as SQL.
 */
export async function getPeopleRecommendations(viewerId: string, limit = 6): Promise<PersonRecommendation[]> {
  const supabase = await createClient();
  const blockedIds = await getBlockedIds(viewerId);

  const [{ data: viewerProfile }, { data: existingConnRows }, { data: candidates }, { data: acceptedRows }] =
    await Promise.all([
      supabase.from("profiles").select("role, university, field_of_study").eq("id", viewerId).single(),
      supabase
        .from("connections")
        .select("requester_id, recipient_id")
        .or(`requester_id.eq.${viewerId},recipient_id.eq.${viewerId}`),
      supabase.from("profiles").select("*").neq("id", viewerId).in("role", ["student", "professional"]),
      supabase.from("connections").select("requester_id, recipient_id").eq("status", "accepted"),
    ]);

  if (!viewerProfile || !candidates) return [];

  const existingIds = new Set(
    (existingConnRows ?? []).map((r) => (r.requester_id === viewerId ? r.recipient_id : r.requester_id)),
  );
  const excluded = new Set([...blockedIds, ...existingIds]);
  const pool = candidates.filter((c) => !excluded.has(c.id));

  const adjacency = new Map<string, Set<string>>();
  const link = (a: string, b: string) => {
    if (!adjacency.has(a)) adjacency.set(a, new Set());
    adjacency.get(a)!.add(b);
  };
  for (const row of acceptedRows ?? []) {
    link(row.requester_id, row.recipient_id);
    link(row.recipient_id, row.requester_id);
  }
  const viewerConnections = adjacency.get(viewerId) ?? new Set<string>();

  const scored = pool.map((candidate) => {
    const candidateConnections = adjacency.get(candidate.id) ?? new Set<string>();
    let mutualCount = 0;
    for (const id of viewerConnections) if (candidateConnections.has(id)) mutualCount++;

    let score = mutualCount * 3;
    if (viewerProfile.university && candidate.university === viewerProfile.university) score += 2;
    if (viewerProfile.field_of_study && candidate.field_of_study === viewerProfile.field_of_study) score += 2;
    if (candidate.role !== viewerProfile.role) score += 1;

    return { candidate, mutualCount, score };
  });

  scored.sort((a, b) => b.score - a.score || +new Date(b.candidate.created_at) - +new Date(a.candidate.created_at));

  return scored.slice(0, limit).map(({ candidate, mutualCount }) => ({
    ...mapProfile(candidate),
    mutualCount,
  }));
}

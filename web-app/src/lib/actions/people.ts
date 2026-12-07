"use server";

import { requireProfile } from "@/lib/auth";
import { getBrowsablePeople, PEOPLE_PAGE_SIZE } from "@/lib/data/people";
import type { Role } from "@/lib/types";

export async function loadMorePeople(offset: number, role?: Exclude<Role, "admin">) {
  const viewer = await requireProfile();
  return getBrowsablePeople({ viewerId: viewer.id, limit: PEOPLE_PAGE_SIZE, offset, role });
}

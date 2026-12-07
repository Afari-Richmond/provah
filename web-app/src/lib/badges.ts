import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";

export type BadgeKey = "first_project" | "networker" | "super_connector" | "verified_pro" | "early_adopter";

export const BADGES: Record<BadgeKey, { label: string; emoji: string; description: string }> = {
  first_project: {
    label: "First Project",
    emoji: "🚀",
    description: "Published their first project",
  },
  networker: {
    label: "Networker",
    emoji: "🤝",
    description: "5 or more connections",
  },
  super_connector: {
    label: "Super Connector",
    emoji: "🌐",
    description: "20 or more connections",
  },
  verified_pro: {
    label: "Verified Pro",
    emoji: "✅",
    description: "Verified industry professional",
  },
  early_adopter: {
    label: "Early Adopter",
    emoji: "🌱",
    description: "One of Provah's first 100 members",
  },
};

// Idempotent — safe to call every time the triggering event happens rather
// than requiring each call site to first check whether the badge is already
// held.
export async function awardBadge(
  supabase: SupabaseClient<Database>,
  userId: string,
  badge: BadgeKey,
) {
  const { data } = await supabase.from("profiles").select("badges").eq("id", userId).maybeSingle();
  const current = data?.badges ?? [];
  if (current.includes(badge)) return;
  await supabase
    .from("profiles")
    .update({ badges: [...current, badge] })
    .eq("id", userId);
}

export async function awardConnectionMilestoneBadges(
  supabase: SupabaseClient<Database>,
  userId: string,
) {
  const { count } = await supabase
    .from("connections")
    .select("id", { count: "exact", head: true })
    .eq("status", "accepted")
    .or(`requester_id.eq.${userId},recipient_id.eq.${userId}`);

  const total = count ?? 0;
  if (total >= 5) await awardBadge(supabase, userId, "networker");
  if (total >= 20) await awardBadge(supabase, userId, "super_connector");
}

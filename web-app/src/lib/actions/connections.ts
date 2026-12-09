"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { requireProfile } from "@/lib/auth";
import { isBlockedEitherWay } from "@/lib/data/blocks";
import { awardConnectionMilestoneBadges } from "@/lib/badges";
import { notifyConnectionAccepted, notifyConnectionRequestReceived } from "@/lib/notifications/email";
import { safeErrorMessage } from "@/lib/safeError";

export async function sendConnectionRequest(recipientId: string) {
  const profile = await requireProfile();
  if (recipientId === profile.id) throw new Error("You can't connect with yourself");
  if (await isBlockedEitherWay(profile.id, recipientId)) {
    throw new Error("You can't connect with this person");
  }
  const supabase = await createClient();

  const { error } = await supabase.from("connections").insert({
    requester_id: profile.id,
    recipient_id: recipientId,
  });

  if (error && error.code !== "23505") throw new Error(safeErrorMessage(error.message));
  // A network call to the auth admin API to look up an email address isn't
  // something the requester should sit through before seeing "request
  // sent" — schedule it after the response instead of awaiting it inline.
  if (!error) after(() => notifyConnectionRequestReceived(recipientId, profile.name));
  revalidatePath(`/profile/${recipientId}`);
}

export async function respondToConnectionRequest(connectionId: string, accept: boolean) {
  const profile = await requireProfile();
  const supabase = await createClient();

  const { data: connection } = await supabase
    .from("connections")
    .select("requester_id")
    .eq("id", connectionId)
    .eq("recipient_id", profile.id)
    .maybeSingle();

  const { error } = await supabase
    .from("connections")
    .update({ status: accept ? "accepted" : "declined", responded_at: new Date().toISOString() })
    .eq("id", connectionId)
    .eq("recipient_id", profile.id);

  if (error) throw new Error(safeErrorMessage(error.message));

  if (accept && connection) {
    await Promise.all([
      awardConnectionMilestoneBadges(supabase, profile.id),
      awardConnectionMilestoneBadges(supabase, connection.requester_id),
    ]);
    after(() => notifyConnectionAccepted(connection.requester_id, profile.name));
  }

  revalidatePath("/notifications");
  revalidatePath("/dashboard");
}

export async function cancelConnection(otherUserId: string) {
  const profile = await requireProfile();
  const supabase = await createClient();

  const { error } = await supabase
    .from("connections")
    .delete()
    .or(
      `and(requester_id.eq.${profile.id},recipient_id.eq.${otherUserId}),and(requester_id.eq.${otherUserId},recipient_id.eq.${profile.id})`,
    );

  if (error) throw new Error(safeErrorMessage(error.message));
  revalidatePath(`/profile/${otherUserId}`);
}

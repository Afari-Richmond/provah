import "server-only";
import { headers } from "next/headers";
import { createAdminClient } from "@/lib/supabase/admin";

export async function getClientIp(): Promise<string> {
  const h = await headers();
  const forwardedFor = h.get("x-forwarded-for");
  if (forwardedFor) return forwardedFor.split(",")[0].trim();
  return h.get("x-real-ip") ?? "unknown";
}

// Routed through the service-role client rather than granting the
// underlying check_rate_limit() function to anon/authenticated — a client
// with its own valid (or no) session calling this directly could pre-fill
// another bucket's count, e.g. griefing a specific IP's signup bucket to
// lock out that legitimate user.
export async function checkRateLimit(
  bucket: string,
  maxAttempts: number,
  windowSeconds: number,
): Promise<boolean> {
  const admin = createAdminClient();
  const { data, error } = await admin.rpc("check_rate_limit", {
    p_bucket: bucket,
    p_max_attempts: maxAttempts,
    p_window_seconds: windowSeconds,
  });
  if (error) {
    console.error("[rateLimit] check failed, failing open", error);
    return true;
  }
  return data ?? true;
}

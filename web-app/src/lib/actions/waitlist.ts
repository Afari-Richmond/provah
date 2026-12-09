"use server";

import { createClient } from "@/lib/supabase/server";
import { checkRateLimit, getClientIp } from "@/lib/rateLimit";

export type WaitlistState = { status: "idle" | "success" | "error"; message?: string };

export async function joinMobileWaitlist(
  _prev: WaitlistState,
  formData: FormData,
): Promise<WaitlistState> {
  const email = String(formData.get("email") || "").trim();
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { status: "error", message: "Enter a valid email." };
  }

  const ip = await getClientIp();
  if (!(await checkRateLimit(`waitlist:${ip}`, 5, 3600))) {
    return { status: "error", message: "Too many requests. Please try again later." };
  }

  const supabase = await createClient();
  const { error } = await supabase.from("mobile_waitlist").insert({ email });

  if (error && error.code !== "23505") {
    return { status: "error", message: "Something went wrong. Try again." };
  }

  return { status: "success" };
}

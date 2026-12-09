"use server";

import { notifyContactFormSubmission } from "@/lib/notifications/email";
import { checkRateLimit, getClientIp } from "@/lib/rateLimit";

export type ContactFormState = { status: "idle" | "success" | "error"; message?: string };

export async function submitContactForm(
  _prev: ContactFormState,
  formData: FormData,
): Promise<ContactFormState> {
  const name = String(formData.get("name") ?? "").trim();
  const email = String(formData.get("email") ?? "").trim();
  const message = String(formData.get("message") ?? "").trim();

  if (!name || !message) return { status: "error", message: "Name and message are required." };
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { status: "error", message: "Enter a valid email." };
  }

  const ip = await getClientIp();
  if (!(await checkRateLimit(`contact:${ip}`, 5, 3600))) {
    return { status: "error", message: "Too many messages. Please try again later." };
  }

  await notifyContactFormSubmission(name, email, message);
  return { status: "success" };
}

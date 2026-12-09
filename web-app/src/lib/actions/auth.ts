"use server";

import { type EmailOtpType } from "@supabase/supabase-js";
import { redirect } from "next/navigation";
import { cookies, headers } from "next/headers";
import { createClient } from "@/lib/supabase/server";
import { awardBadge } from "@/lib/badges";
import { checkRateLimit, getClientIp } from "@/lib/rateLimit";
import { safeErrorMessage } from "@/lib/safeError";

// Reset-password emails need a redirect link that matches whatever host the
// request actually came in on — a hardcoded production URL would make every
// reset link sent from local dev (or a preview deploy) point at production
// instead, breaking the flow entirely for anyone not testing in prod itself.
//
// The incoming Host header is attacker-controlled (trivial to spoof on a
// request to our own domain), so it's checked against an allowlist before
// ever being used to build a link that gets emailed out — otherwise someone
// could request a reset for a victim's email with a forged Host header and
// have the victim's reset link point at an attacker-controlled domain.
const ALLOWED_RESET_HOSTS = [
  "provah.live",
  "www.provah.live",
  "app.provah.live",
  "admin.provah.live",
];

function isAllowedHost(host: string) {
  return (
    ALLOWED_RESET_HOSTS.includes(host) ||
    host === "localhost" ||
    host.startsWith("localhost:") ||
    host === "127.0.0.1" ||
    host.startsWith("127.0.0.1:") ||
    host.endsWith(".vercel.app")
  );
}

async function getSiteUrl() {
  const h = await headers();
  const host = h.get("host");
  if (host && isAllowedHost(host)) {
    const proto =
      h.get("x-forwarded-proto") ??
      (host.startsWith("localhost") || host.startsWith("127.0.0.1") ? "http" : "https");
    return `${proto}://${host}`;
  }
  return process.env.NEXT_PUBLIC_SITE_URL ?? "https://app.provah.live";
}

export type AuthFormState = { error: string | null };

export async function signUp(_prev: AuthFormState, formData: FormData): Promise<AuthFormState> {
  const ip = await getClientIp();
  if (!(await checkRateLimit(`signup:${ip}`, 5, 3600))) {
    return { error: "Too many signup attempts. Please try again in a while." };
  }

  const password = String(formData.get("password"));
  if (password.length < 8) return { error: "Password must be at least 8 characters." };

  const supabase = await createClient();
  const role = String(formData.get("role"));

  const data =
    role === "professional"
      ? {
          role: "professional",
          name: String(formData.get("name")),
          company: String(formData.get("company")),
          title: String(formData.get("title")),
        }
      : {
          role: "student",
          name: String(formData.get("name")),
          university: String(formData.get("university")),
          field_of_study: String(formData.get("field")),
        };

  const email = String(formData.get("email"));

  const { data: signUpData, error } = await supabase.auth.signUp({
    email,
    password,
    options: { data },
  });

  if (error) return { error: safeErrorMessage(error.message) };

  if (signUpData.user) {
    const { count } = await supabase.from("profiles").select("id", { count: "exact", head: true });
    if ((count ?? 0) <= 100) {
      await awardBadge(signUpData.user.id, "early_adopter");
    }
  }

  if (signUpData.session) redirect("/dashboard");
  redirect(`/signup/check-email?email=${encodeURIComponent(email)}`);
}

export type ResendState = { sent: boolean; error: string | null };

export async function resendConfirmation(
  _prev: ResendState,
  formData: FormData,
): Promise<ResendState> {
  const supabase = await createClient();
  const { error } = await supabase.auth.resend({
    type: "signup",
    email: String(formData.get("email")),
  });

  if (error) return { sent: false, error: safeErrorMessage(error.message) };
  return { sent: true, error: null };
}

export async function logIn(_prev: AuthFormState, formData: FormData): Promise<AuthFormState> {
  const ip = await getClientIp();
  if (!(await checkRateLimit(`login:${ip}`, 10, 900))) {
    return { error: "Too many login attempts. Please try again in a few minutes." };
  }

  const supabase = await createClient();

  const { error } = await supabase.auth.signInWithPassword({
    email: String(formData.get("email")),
    password: String(formData.get("password")),
  });

  if (error) {
    if (error.code === "email_not_confirmed") {
      redirect(
        `/signup/check-email?email=${encodeURIComponent(String(formData.get("email")))}`,
      );
    }
    return { error: "That email/password combination doesn't match an account." };
  }

  const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
  if (aal && aal.nextLevel === "aal2" && aal.currentLevel !== aal.nextLevel) {
    redirect("/login/mfa");
  }

  redirect("/dashboard");
}

export async function confirmEmail(formData: FormData) {
  const token_hash = String(formData.get("token_hash"));
  const type = formData.get("type") as EmailOtpType;
  const next = String(formData.get("next") || "/dashboard");

  const supabase = await createClient();
  const { error } = await supabase.auth.verifyOtp({ type, token_hash });

  if (error) redirect("/login?error=confirmation_failed");
  redirect(next);
}

export type RequestResetState = { sent: boolean; error: string | null };

export async function requestPasswordReset(
  _prev: RequestResetState,
  formData: FormData,
): Promise<RequestResetState> {
  const email = String(formData.get("email") ?? "").trim();
  if (!email) return { sent: false, error: "Enter your email address." };

  const ip = await getClientIp();
  if (!(await checkRateLimit(`password-reset:${ip}`, 5, 3600))) {
    return { sent: false, error: "Too many requests. Please try again in a while." };
  }

  const supabase = await createClient();
  const siteUrl = await getSiteUrl();
  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${siteUrl}/auth/confirm?next=/auth/reset-password`,
  });

  // Supabase returns success even for unknown emails (anti-enumeration);
  // surface that same ambiguity to the user rather than confirming an account exists.
  if (error && error.code !== "over_email_send_rate_limit") {
    return { sent: false, error: safeErrorMessage(error.message) };
  }
  return { sent: true, error: null };
}

export type ResetPasswordState = { error: string | null };

export async function resetPassword(
  _prev: ResetPasswordState,
  formData: FormData,
): Promise<ResetPasswordState> {
  const password = String(formData.get("password") ?? "");
  if (password.length < 8) return { error: "Password must be at least 8 characters." };

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "That reset link has expired. Request a new one." };

  const { error } = await supabase.auth.updateUser({ password });
  if (error) return { error: safeErrorMessage(error.message) };

  // The recovery link signs the browser in on its own (so updateUser has a
  // session to act on) — but auto-continuing straight into the dashboard
  // from that recovery session means anyone with the email link also gets
  // an authenticated session for free. Drop it and send them back to log in
  // with the password they just set, same cookie cleanup as logOut().
  await supabase.auth.signOut();
  const cookieStore = await cookies();
  for (const { name } of cookieStore.getAll()) {
    if (!name.startsWith("sb-")) continue;
    cookieStore.set(name, "", { expires: new Date(0), path: "/" });
    if (process.env.NEXT_PUBLIC_COOKIE_DOMAIN) {
      cookieStore.set(name, "", {
        expires: new Date(0),
        path: "/",
        domain: process.env.NEXT_PUBLIC_COOKIE_DOMAIN,
      });
    }
  }

  redirect("/login?reset=success");
}

export async function logOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();

  // signOut() only clears the auth cookie under the currently-configured
  // domain (.provah.live in production). A session started before the
  // app.provah.live/provah.live split rolled out is host-scoped instead
  // (app.provah.live only) and survives that clear as a separate cookie —
  // explicitly expire both scopes so no stale session lingers.
  const cookieStore = await cookies();
  for (const { name } of cookieStore.getAll()) {
    if (!name.startsWith("sb-")) continue;
    cookieStore.set(name, "", { expires: new Date(0), path: "/" });
    if (process.env.NEXT_PUBLIC_COOKIE_DOMAIN) {
      cookieStore.set(name, "", {
        expires: new Date(0),
        path: "/",
        domain: process.env.NEXT_PUBLIC_COOKIE_DOMAIN,
      });
    }
  }

  redirect("/login");
}

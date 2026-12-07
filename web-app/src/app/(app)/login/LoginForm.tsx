"use client";

import { useActionState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { AuthShell } from "@/components/layout/AuthShell";
import { Button } from "@/components/ui/Button";
import { TextField } from "@/components/ui/Field";
import { logIn, type AuthFormState } from "@/lib/actions/auth";

const initialState: AuthFormState = { error: null };

export function LoginForm({ isAdmin = false }: { isAdmin?: boolean }) {
  const [state, formAction, pending] = useActionState(logIn, initialState);
  const searchParams = useSearchParams();
  const confirmationFailed = searchParams.get("error") === "confirmation_failed";
  const resetSuccess = searchParams.get("reset") === "success";

  return (
    <AuthShell
      centered={isAdmin}
      eyebrow={isAdmin ? "Admin access" : "Welcome back"}
      title={isAdmin ? "Log in to the admin panel" : "Log in to Provah"}
      subtitle={
        isAdmin
          ? "Restricted to Provah admins."
          : "Pick up right where you left off."
      }
      footer={
        isAdmin ? null : (
          <p className="text-center font-(family-name:--font-space-grotesk) text-sm text-black/50">
            Don&apos;t have an account?{" "}
            <Link href="/signup" className="font-semibold text-[var(--color-primary)]">
              Sign up
            </Link>
          </p>
        )
      }
    >
      <form action={formAction} className="flex flex-col gap-5">
        {confirmationFailed && (
          <p role="alert" className="font-(family-name:--font-space-grotesk) text-sm text-[var(--color-danger)]">
            That confirmation link is invalid or expired. Log in to request a new one.
          </p>
        )}
        {resetSuccess && (
          <p role="status" className="font-(family-name:--font-space-grotesk) text-sm text-[var(--color-success)]">
            Password updated. Log in with your new password.
          </p>
        )}
        <TextField
          label="Email"
          name="email"
          type="email"
          autoComplete="email"
          placeholder="you@university.edu"
          required
        />
        <TextField
          label="Password"
          name="password"
          type="password"
          autoComplete="current-password"
          placeholder="Your password"
          required
        />

        {state.error && (
          <p role="alert" aria-live="assertive" className="font-(family-name:--font-space-grotesk) text-sm text-[var(--color-danger)]">
            {state.error}
          </p>
        )}

        <div className="flex items-center justify-end">
          {isAdmin ? (
            <p className="font-(family-name:--font-space-grotesk) text-xs text-black/50">
              Locked out? Contact another admin to reset your access.
            </p>
          ) : (
            <Link
              href="/forgot-password"
              className="font-(family-name:--font-space-grotesk) text-sm font-semibold text-[var(--color-primary)]"
            >
              Forgot password?
            </Link>
          )}
        </div>

        <Button type="submit" variant="primary" className="mt-2 w-full" loading={pending}>
          {pending ? "Logging in..." : "Log in"}
        </Button>
      </form>
    </AuthShell>
  );
}

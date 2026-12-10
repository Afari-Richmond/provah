import Link from "next/link";
import { TopDecor } from "./TopDecor";
import { Logo } from "./Logo";
import { AdminGlobalSearch } from "@/components/admin/AdminGlobalSearch";
import { LogoutButton } from "@/components/ui/LogoutButton";
import { NotificationsDropdown } from "@/components/notifications/NotificationsDropdown";
import type { Notification } from "@/lib/types";

const links = [
  { href: "/admin/dashboard", label: "Dashboard" },
  { href: "/admin/review-queue", label: "Review queue" },
  { href: "/admin/reports", label: "Reports" },
  { href: "/admin/professionals", label: "Professionals" },
  { href: "/admin/users", label: "Users" },
  { href: "/admin/analytics", label: "Analytics" },
  { href: "/admin/audit-log", label: "Audit log" },
];

export function AdminNav({
  active,
  adminId,
  notifications,
  unreadCount,
}: {
  active?: string;
  adminId: string;
  notifications: Notification[];
  unreadCount: number;
}) {
  return (
    <header className="sticky top-0 z-20 bg-white">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-full focus:bg-[var(--color-ink)] focus:px-4 focus:py-2 focus:font-(family-name:--font-space-mono) focus:text-xs focus:font-bold focus:uppercase focus:text-white"
      >
        Skip to content
      </a>
      <TopDecor />
      {/* The left (logo/links) and right (search/notifications/logout) clusters
          can together exceed the viewport width on laptop-size screens — with
          plain flex+justify-between that overflow was hard-clipped and the
          right-side controls became unreachable. overflow-x-auto turns that
          into a scrollable row instead, so nothing is ever unreachable. */}
      <div className="flex items-center gap-10 overflow-x-auto border-b border-[var(--color-border)] px-6 py-4 sm:px-10">
        <div className="flex shrink-0 items-center gap-10">
          <Logo href="/admin/dashboard" />
          <span className="pv-border rounded-full bg-[var(--color-ink)] px-3 py-1 font-(family-name:--font-space-mono) text-[10px] font-bold uppercase tracking-[0.05em] text-white">
            Admin
          </span>
          <nav aria-label="Admin" className="hidden items-center gap-8 md:flex">
            {links.map((l) => (
              <Link
                key={l.href}
                href={l.href}
                aria-current={active === l.href ? "page" : undefined}
                className={`shrink-0 font-(family-name:--font-space-mono) text-xs font-bold uppercase tracking-[0.05em] transition-colors ${
                  active === l.href
                    ? "text-[var(--color-ink)]"
                    : "text-black/60 hover:text-[var(--color-ink)]"
                }`}
              >
                {l.label}
              </Link>
            ))}
          </nav>
        </div>
        <div className="ml-auto flex shrink-0 items-center gap-6">
          <AdminGlobalSearch />
          <NotificationsDropdown notifications={notifications} unreadCount={unreadCount} userId={adminId} />
          <Link
            href="/discover"
            className="shrink-0 font-(family-name:--font-space-mono) text-xs font-bold uppercase tracking-[0.05em] text-black/60 hover:text-[var(--color-ink)]"
          >
            Exit admin
          </Link>
          {/* AdminNav had no sign-out control at all, so admins had to
              leave the admin area first to log out via the app nav. */}
          <LogoutButton className="shrink-0 font-(family-name:--font-space-mono) text-xs font-bold uppercase tracking-[0.05em] text-black/60 hover:text-[var(--color-danger)]">
            Log out
          </LogoutButton>
        </div>
      </div>
    </header>
  );
}

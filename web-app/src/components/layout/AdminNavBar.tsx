import { requireRole } from "@/lib/auth";
import { getNotifications, getUnreadNotificationCount } from "@/lib/data/notifications";
import { AdminNav } from "./AdminNav";

export async function AdminNavBar({ active }: { active?: string }) {
  const admin = await requireRole("admin");
  const [unreadCount, notifications] = await Promise.all([
    getUnreadNotificationCount(admin.id),
    getNotifications(admin.id),
  ]);

  return (
    <AdminNav
      active={active}
      adminId={admin.id}
      unreadCount={unreadCount}
      notifications={notifications.slice(0, 8)}
    />
  );
}

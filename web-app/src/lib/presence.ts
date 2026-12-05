/** Keep in sync with PresenceHeartbeat's 60s interval, plus a buffer for lag. */
const ONLINE_THRESHOLD_MS = 90_000;

export function isRecentlyOnline(lastSeenAt: string | null | undefined): boolean {
  if (!lastSeenAt) return false;
  return Date.now() - new Date(lastSeenAt).getTime() < ONLINE_THRESHOLD_MS;
}

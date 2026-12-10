import { NextResponse, type NextRequest } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { checkRateLimit, getClientIp } from "@/lib/rateLimit";

// First-party analytics ingestion — fires from every page (marketing and
// app) for every visitor, logged in or not, so it has to be reachable
// without auth and excluded from the session-gating middleware (see
// src/middleware.ts). Rate-limited generously since normal browsing can
// easily fire several of these a minute; the ceiling is there purely to
// stop a scripted flood, not to throttle real usage.
const MAX_EVENTS_PER_MINUTE = 120;

type EventPayload =
  | { type: "session"; sessionId: string; landingPath: string; referrer: string | null }
  | { type: "pageview"; sessionId: string; path: string; enteredAt: string; durationMs: number | null }
  | { type: "click"; sessionId: string; path: string; label: string };

function isValidPayload(body: unknown): body is EventPayload {
  if (!body || typeof body !== "object") return false;
  const b = body as Record<string, unknown>;
  if (typeof b.sessionId !== "string" || b.sessionId.length > 100) return false;
  if (b.type === "session") {
    return typeof b.landingPath === "string" && b.landingPath.length < 2048;
  }
  if (b.type === "pageview") {
    return (
      typeof b.path === "string" &&
      b.path.length < 2048 &&
      typeof b.enteredAt === "string" &&
      (b.durationMs === null || typeof b.durationMs === "number")
    );
  }
  if (b.type === "click") {
    return typeof b.path === "string" && b.path.length < 2048 && typeof b.label === "string" && b.label.length < 200;
  }
  return false;
}

// Creates the session row on its first-ever event (whichever type that
// happens to be — a race or a dropped initial "session" beacon shouldn't
// leave later pageviews/clicks with no session to reference), and just
// bumps last_seen_at on every event after that. Never overwrites
// landing_path/referrer once set — an upsert here would clobber the
// original landing page with whatever path the visitor happens to be on
// by the time a later pageview/click event arrives.
async function touchSession(sessionId: string, landingPath: string, referrer: string | null) {
  const admin = createAdminClient();
  const { data: existing } = await admin
    .from("analytics_sessions")
    .select("id")
    .eq("id", sessionId)
    .maybeSingle();

  if (existing) {
    await admin
      .from("analytics_sessions")
      .update({ last_seen_at: new Date().toISOString() })
      .eq("id", sessionId);
  } else {
    await admin.from("analytics_sessions").insert({ id: sessionId, landing_path: landingPath, referrer });
  }
}

export async function POST(request: NextRequest) {
  const ip = await getClientIp();
  if (!(await checkRateLimit(`analytics:${ip}`, MAX_EVENTS_PER_MINUTE, 60))) {
    return NextResponse.json({ ok: false }, { status: 429 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ ok: false }, { status: 400 });
  }

  if (!isValidPayload(body)) {
    return NextResponse.json({ ok: false }, { status: 400 });
  }

  const admin = createAdminClient();

  if (body.type === "session") {
    await touchSession(body.sessionId, body.landingPath, body.referrer);
    return NextResponse.json({ ok: true });
  }

  if (body.type === "pageview") {
    await touchSession(body.sessionId, body.path, null);
    await admin.from("analytics_pageviews").insert({
      session_id: body.sessionId,
      path: body.path,
      entered_at: body.enteredAt,
      duration_ms: body.durationMs,
    });
    return NextResponse.json({ ok: true });
  }

  // click
  await touchSession(body.sessionId, body.path, null);
  await admin.from("analytics_clicks").insert({
    session_id: body.sessionId,
    path: body.path,
    label: body.label,
  });
  return NextResponse.json({ ok: true });
}

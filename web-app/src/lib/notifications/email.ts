import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";

const FROM_ADDRESS = "Provah <notifications@provah.live>";

// No RESEND_API_KEY means transactional email isn't configured yet — every
// call below degrades to a no-op (logged once per call) instead of
// throwing, so the connection/verification/review flows that trigger these
// never break just because email isn't wired up.
async function sendEmail({ to, subject, html }: { to: string; subject: string; html: string }) {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    console.warn(`[email] RESEND_API_KEY not set — skipping email "${subject}" to ${to}`);
    return;
  }

  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ from: FROM_ADDRESS, to, subject, html }),
    });
    if (!res.ok) {
      console.error(`[email] Resend API error ${res.status} sending "${subject}" to ${to}`);
    }
  } catch (err) {
    console.error(`[email] Failed to send "${subject}" to ${to}`, err);
  }
}

type NotifiableUser = { email: string; name: string; notifyConnections: boolean; notifyProjects: boolean };

async function getNotifiableUser(userId: string): Promise<NotifiableUser | null> {
  const admin = createAdminClient();
  const [{ data: authUser }, { data: profile }] = await Promise.all([
    admin.auth.admin.getUserById(userId),
    admin.from("profiles").select("name, notification_preferences").eq("id", userId).maybeSingle(),
  ]);

  const email = authUser.user?.email;
  if (!email || !profile) return null;

  const prefs = (profile.notification_preferences as Record<string, boolean> | null) ?? {};
  return {
    email,
    name: profile.name,
    notifyConnections: prefs.connections ?? true,
    notifyProjects: prefs.project_updates ?? true,
  };
}

function wrapEmail(title: string, body: string) {
  return `
    <div style="font-family:sans-serif;max-width:480px;margin:0 auto;padding:32px 24px;">
      <h1 style="font-size:20px;color:#161216;">${title}</h1>
      <p style="font-size:15px;line-height:1.6;color:#444;">${body}</p>
      <p style="margin-top:32px;font-size:12px;color:#999;">Provah · provah.live</p>
    </div>
  `;
}

export async function notifyConnectionRequestReceived(recipientId: string, requesterName: string) {
  const user = await getNotifiableUser(recipientId);
  if (!user || !user.notifyConnections) return;
  await sendEmail({
    to: user.email,
    subject: `${requesterName} wants to connect on Provah`,
    html: wrapEmail(
      "New connection request",
      `<strong>${requesterName}</strong> sent you a connection request on Provah. Log in to accept or decline it.`,
    ),
  });
}

export async function notifyConnectionAccepted(requesterId: string, accepterName: string) {
  const user = await getNotifiableUser(requesterId);
  if (!user || !user.notifyConnections) return;
  await sendEmail({
    to: user.email,
    subject: `${accepterName} accepted your connection request`,
    html: wrapEmail(
      "You're connected",
      `<strong>${accepterName}</strong> accepted your connection request on Provah. You can now message each other directly.`,
    ),
  });
}

export async function notifyProjectDecision(
  studentId: string,
  projectTitle: string,
  approved: boolean,
  reason?: string,
) {
  const user = await getNotifiableUser(studentId);
  if (!user || !user.notifyProjects) return;
  await sendEmail({
    to: user.email,
    subject: approved
      ? `"${projectTitle}" was published on Provah`
      : `"${projectTitle}" needs changes before it can be published`,
    html: wrapEmail(
      approved ? "Your project is live" : "Your project needs changes",
      approved
        ? `<strong>${projectTitle}</strong> has been reviewed and published — it's now visible on Discover.`
        : `<strong>${projectTitle}</strong> wasn't approved this time.${reason ? ` Reason: ${reason}` : ""} You can edit it and resubmit.`,
    ),
  });
}

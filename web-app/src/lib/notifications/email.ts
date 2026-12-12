import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";

const FROM_ADDRESS = "Provah <notifications@provah.live>";
const TEAM_INBOX = "hello@provah.live";
const APP_URL = "https://app.provah.live";
const LOGO_URL = "https://provah.live/images/provah-logo.png";
const STRIPE_COLORS = ["#6C4CE0", "#FF7A30", "#161221", "#9B80EC", "#FFB380"];

// Contact-form input is public and unauthenticated — escape before
// interpolating into HTML so a submitted name/message can't inject markup
// into the email the team receives.
function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

// No RESEND_API_KEY means transactional email isn't configured yet — every
// call below degrades to a no-op (logged once per call) instead of
// throwing, so the connection/verification/review flows that trigger these
// never break just because email isn't wired up.
async function sendEmail({
  to,
  subject,
  html,
  replyTo,
}: {
  to: string;
  subject: string;
  html: string;
  replyTo?: string;
}) {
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
      body: JSON.stringify({ from: FROM_ADDRESS, to, subject, html, reply_to: replyTo }),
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

// Branded wrapper every transactional email goes through: the same 5-color
// stripe + wordmark used across the app's own nav (TopDecor + Logo), built
// with a table-based layout since email clients strip flexbox/grid.
function wrapEmail(title: string, body: string, cta?: { label: string; url: string }) {
  const stripeCells = STRIPE_COLORS.map(
    (c) => `<td width="20%" style="width:20%;background:${c};height:6px;line-height:6px;font-size:0;">&nbsp;</td>`,
  ).join("");
  const ctaHtml = cta
    ? `
      <table role="presentation" cellpadding="0" cellspacing="0" style="margin:28px 0 4px;">
        <tr>
          <td style="border-radius:999px;background:#FFA800;">
            <a href="${cta.url}" style="display:inline-block;padding:13px 26px;font-family:'Courier New',monospace;font-weight:700;font-size:13px;letter-spacing:0.03em;text-transform:uppercase;color:#161216;text-decoration:none;">
              ${cta.label}
            </a>
          </td>
        </tr>
      </table>`
    : "";

  return `<!doctype html>
    <html>
    <head><meta charset="utf-8" /><meta name="viewport" content="width=device-width, initial-scale=1" /></head>
    <body style="margin:0;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#F4F2FB;padding:32px 0;">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" style="max-width:480px;background:#ffffff;border-radius:20px;overflow:hidden;border:2px solid #161216;">
            <tr>${stripeCells}</tr>
            <tr>
              <td colspan="5" style="padding:28px 32px 8px;">
                <img src="${LOGO_URL}" alt="Provah" height="28" style="display:block;height:28px;width:auto;" />
              </td>
            </tr>
            <tr>
              <td colspan="5" style="padding:12px 32px 4px;">
                <h1 style="margin:0;font-family:Georgia,serif;font-size:21px;color:#161216;">${title}</h1>
              </td>
            </tr>
            <tr>
              <td colspan="5" style="padding:8px 32px 4px;">
                <p style="margin:0;font-size:15px;line-height:1.6;color:#444;">${body}</p>
                ${ctaHtml}
              </td>
            </tr>
            <tr>
              <td colspan="5" style="padding:28px 32px 24px;border-top:1px solid rgba(22,18,22,0.1);margin-top:24px;">
                <p style="margin:16px 0 0;font-size:12px;color:#999;">Provah · Connecting Ideas to Possibilities · provah.live</p>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
    </body>
    </html>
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
      `<strong>${requesterName}</strong> sent you a connection request on Provah.`,
      { label: "Review request", url: `${APP_URL}/people` },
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
      { label: "Send a message", url: `${APP_URL}/messages` },
    ),
  });
}

export async function notifyProjectDecision(
  studentId: string,
  projectId: string,
  projectTitle: string,
  approved: boolean,
  reason?: string,
) {
  const user = await getNotifiableUser(studentId);
  if (!user || !user.notifyProjects) return;

  const reasonBlock = reason
    ? `<div style="margin-top:14px;padding:12px 16px;border-radius:12px;background:#F4F2FB;border:1px solid rgba(22,18,22,0.1);">
        <p style="margin:0;font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:0.03em;color:#6C4CE0;">Reviewer feedback</p>
        <p style="margin:6px 0 0;font-size:14px;line-height:1.5;color:#333;">${reason}</p>
      </div>`
    : "";

  await sendEmail({
    to: user.email,
    subject: approved
      ? `"${projectTitle}" was published on Provah`
      : `"${projectTitle}" needs changes before it can be published`,
    html: wrapEmail(
      approved ? "Your project is live" : "Your project needs changes",
      (approved
        ? `<strong>${projectTitle}</strong> has been reviewed and published — it's now visible to everyone on Discover.`
        : `<strong>${projectTitle}</strong> wasn't approved this time. You can make the requested changes and resubmit it for another review.`) +
        reasonBlock,
      {
        label: approved ? "View your project" : "Edit and resubmit",
        url: approved ? `${APP_URL}/projects/${projectId}` : `${APP_URL}/projects/${projectId}/edit`,
      },
    ),
  });
}

// Sent when an admin provisions a brand-new account directly (currently
// only used for other admins, since public signup has no admin option).
// Unlike the notifications above, this isn't gated on notification
// preferences — there's no profile row with preferences to check until
// this email's own link is followed, and it's essential account setup
// rather than an opt-outable notification.
export async function notifyAdminAccountInvited(email: string, name: string, inviteLink: string) {
  await sendEmail({
    to: email,
    subject: "You've been added as a Provah admin",
    html: wrapEmail(
      "You're in",
      `Hi ${name}, you've been given admin access on Provah. Use the link below to set your password and sign in.`,
      { label: "Set your password", url: inviteLink },
    ),
  });
}

// Manually triggered by an admin from a student's profile (not automatic,
// not repeating) — so unlike the opt-outable notifications above, this
// doesn't check notification_preferences. An admin choosing to nudge one
// specific student is a deliberate one-off action, not the kind of
// recurring notification those preferences exist to let someone turn off.
export async function notifyProjectReminder(studentId: string) {
  const user = await getNotifiableUser(studentId);
  if (!user) return;

  await sendEmail({
    to: user.email,
    subject: "Don't forget to submit your project on Provah",
    html: wrapEmail(
      "Your final-year project deserves an audience",
      `Hi ${user.name}, you signed up on Provah but haven't submitted a project yet. It only takes a few minutes, and once it's reviewed it'll be visible to industry professionals who can help take it further.`,
      { label: "Submit your project", url: `${APP_URL}/projects/new` },
    ),
  });
}

// A visitor-submitted contact form has no account/notification-preferences
// row to check against — always sends, straight to the team inbox, with
// reply-to set to the submitter so replying from the inbox goes directly
// to them rather than to notifications@.
export async function notifyContactFormSubmission(name: string, email: string, message: string) {
  await sendEmail({
    to: TEAM_INBOX,
    replyTo: email,
    subject: `New contact form message from ${name}`,
    html: wrapEmail(
      "New contact form submission",
      `<strong>${escapeHtml(name)}</strong> (${escapeHtml(email)}) wrote:</p><p style="margin-top:12px;white-space:pre-wrap;">${escapeHtml(message)}`,
    ),
  });
}

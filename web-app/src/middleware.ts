import { type NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/middleware";

export async function middleware(request: NextRequest) {
  return updateSession(request);
}

export const config = {
  // /og is a dynamically-generated social-preview image (next/og), fetched
  // by unauthenticated crawlers (Twitter, Slack, iMessage link unfurling)
  // that never carry a session cookie — without this exclusion it fell
  // through to the app's auth gate below and 307'd to /login instead of
  // returning image bytes, breaking every page's link preview.
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|framerusercontent.com|images|og$|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};

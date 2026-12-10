import { type NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/middleware";

export async function middleware(request: NextRequest) {
  return updateSession(request);
}

export const config = {
  // /api/analytics fires from every page, logged in or not — the
  // session-gating logic below would otherwise 307 an anonymous visitor's
  // tracking beacon to /login instead of recording it, which is most of
  // what this endpoint exists to capture in the first place.
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|framerusercontent.com|images|api/analytics|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};

import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { supabaseCookieOptions } from "./cookie-options";

const PUBLIC_APP_ROUTES = ["/login", "/signup"];

const MARKETING_HOST = "provah.live";
const APP_HOST = "app.provah.live";
const ADMIN_HOST = "admin.provah.live";

// Where the site lived before moving to provah.live — kept only so anyone
// who still has that old link lands on the real site instead of whatever
// that domain serves today. Takes effect once this host is pointed at this
// Vercel project (currently points elsewhere); the redirect itself is a
// no-op until then.
const LEGACY_HOSTS = ["provah.richmondafari.me"];

// Every physical /admin/<segment> page, addressed at its own root on the
// admin host (admin.provah.live/users, not /admin/users).
const ADMIN_SEGMENTS = [
  "dashboard",
  "review-queue",
  "reports",
  "professionals",
  "users",
  "analytics",
  "audit-log",
];

export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookieOptions: supabaseCookieOptions,
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          supabaseResponse = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options),
          );
        },
      },
    },
  );

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { search } = request.nextUrl;
  const rawPathname = request.nextUrl.pathname;
  const hostname = request.nextUrl.hostname;

  if (LEGACY_HOSTS.includes(hostname)) {
    return NextResponse.redirect(new URL(`https://${MARKETING_HOST}${rawPathname}${search}`), 301);
  }

  // app.provah.live / provah.live / admin.provah.live split — only on the
  // real production hosts. Localhost and Vercel preview URLs have no
  // subdomains, so this is a no-op there and the single-domain behavior
  // below still applies (admin stays reachable at /admin as before).
  const onAppHost = hostname === APP_HOST;
  const onMarketingHost = hostname === MARKETING_HOST || hostname === `www.${MARKETING_HOST}`;
  const onAdminHost = hostname === ADMIN_HOST;

  // /admin/* hit on one of the other *real* production hosts gets sent to
  // the admin one, with the "/admin" prefix stripped since the subdomain
  // serves those routes at its own root (admin.provah.live/users, not
  // /admin/users). Scoped to onAppHost/onMarketingHost specifically, not
  // just "any host that isn't admin" — localhost and preview deployments
  // have no subdomain split at all, and still need /admin/* to work as a
  // normal same-host path there.
  if ((onAppHost || onMarketingHost) && rawPathname.startsWith("/admin")) {
    const rest = rawPathname.slice("/admin".length) || "/";
    return NextResponse.redirect(new URL(`https://${ADMIN_HOST}${rest}${search}`));
  }

  // On the admin host, "/users" addresses what's physically /admin/users —
  // rewritten transparently further down rather than redirected (keeps the
  // clean URL), but auth routes still need to resolve to their real pages.
  const isAdminAuthRoute =
    rawPathname === "/login" ||
    rawPathname === "/login/mfa" ||
    rawPathname === "/forgot-password" ||
    rawPathname.startsWith("/auth/");

  // Anything else on this host that isn't one of the admin panel's own
  // pages — a report's "view project"/"view profile" link, a future
  // in-admin "Message" button landing on /messages/:id, "Exit admin" to
  // /discover — belongs to the regular app, which doesn't exist under this
  // subdomain at all. Send it across to app.provah.live instead of letting
  // it fall into the /admin/* rewrite below and 404.
  const isKnownAdminRoute =
    rawPathname === "/" ||
    rawPathname.startsWith("/admin") ||
    ADMIN_SEGMENTS.some((seg) => rawPathname === `/${seg}` || rawPathname.startsWith(`/${seg}/`));

  if (onAdminHost && !isAdminAuthRoute && !isKnownAdminRoute) {
    return NextResponse.redirect(new URL(`https://${APP_HOST}${rawPathname}${search}`));
  }

  const needsAdminRewrite = onAdminHost && !isAdminAuthRoute && !rawPathname.startsWith("/admin");
  const pathname = needsAdminRewrite ? `/admin${rawPathname === "/" ? "" : rawPathname}` : rawPathname;

  // There's no page at exactly "/admin" itself (the real pages are its
  // subpaths) — land on the dashboard instead of 404ing on a bare /admin or
  // admin.provah.live/.
  if (pathname === "/admin") {
    const url = request.nextUrl.clone();
    url.pathname = onAdminHost ? "/dashboard" : "/admin/dashboard";
    return NextResponse.redirect(url);
  }

  const isMarketingRoute =
    pathname === "/" ||
    ["/about", "/categories", "/showcase", "/how-it-works", "/features", "/terms", "/privacy", "/contact"].some(
      (p) => pathname === p || pathname.startsWith(`${p}/`),
    );

  if (onAppHost && pathname === "/") {
    const url = request.nextUrl.clone();
    url.pathname = "/dashboard";
    return NextResponse.redirect(url);
  }

  if (onAppHost && isMarketingRoute) {
    return NextResponse.redirect(new URL(`https://${MARKETING_HOST}${pathname}${search}`));
  }

  if (onMarketingHost && !isMarketingRoute) {
    return NextResponse.redirect(new URL(`https://${APP_HOST}${pathname}${search}`));
  }

  function finish(response: NextResponse) {
    if (!needsAdminRewrite) return response;
    // Copy whatever this response was going to do (redirect, or the plain
    // pass-through) onto a rewrite instead, carrying over any auth cookies
    // Supabase refreshed above — a rewrite has to be the final response,
    // but every check above still needed to run against the *effective*
    // /admin/... path first.
    if (response.headers.get("location")) return response;
    const url = request.nextUrl.clone();
    url.pathname = pathname;
    const rewritten = NextResponse.rewrite(url);
    response.cookies.getAll().forEach((c) => rewritten.cookies.set(c.name, c.value));
    return rewritten;
  }

  if (isMarketingRoute) {
    return finish(supabaseResponse);
  }

  const isPublicAppRoute =
    PUBLIC_APP_ROUTES.includes(pathname) ||
    pathname === "/signup/check-email" ||
    pathname.startsWith("/auth/");

  if (!user && !isPublicAppRoute) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    return NextResponse.redirect(url);
  }

  // Bounce an already-logged-in user away from "log back in"/"sign up" pages,
  // but not away from /auth/* — a password-recovery link signs the browser
  // in (via a temporary recovery session) specifically so it can reach
  // /auth/reset-password next, and /auth/confirm needs to run regardless of
  // whether a session already exists. Treating either as "already logged in,
  // nothing to do here" bounced the user straight back to the dashboard
  // before they ever saw the reset-password form.
  if (user && isPublicAppRoute && !pathname.startsWith("/auth/")) {
    const url = request.nextUrl.clone();
    url.pathname = "/dashboard";
    return NextResponse.redirect(url);
  }

  if (user) {
    const { data: profile } = await supabase
      .from("profiles")
      .select("role, suspended")
      .eq("id", user.id)
      .single();

    if (profile?.suspended) {
      await supabase.auth.signOut();
      const url = request.nextUrl.clone();
      url.pathname = "/login";
      url.searchParams.set("suspended", "1");
      return NextResponse.redirect(url);
    }

    // A verified TOTP factor means this session must clear a 2FA challenge
    // before it's trusted at aal2 — a password-only sign-in leaves it stuck
    // at aal1, and every protected route needs to bounce to the challenge
    // page until that's cleared, not just the page that happened to initiate
    // sign-in.
    const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
    const mfaPending = Boolean(aal && aal.nextLevel === "aal2" && aal.currentLevel !== aal.nextLevel);

    if (mfaPending && pathname !== "/login/mfa") {
      const url = request.nextUrl.clone();
      url.pathname = "/login/mfa";
      return NextResponse.redirect(url);
    }
    if (!mfaPending && pathname === "/login/mfa") {
      const url = request.nextUrl.clone();
      url.pathname = "/dashboard";
      return NextResponse.redirect(url);
    }

    if ((onAdminHost || pathname.startsWith("/admin")) && profile?.role !== "admin") {
      if (onAdminHost) return NextResponse.redirect(new URL(`https://${APP_HOST}/dashboard`));
      const url = request.nextUrl.clone();
      url.pathname = "/dashboard";
      return NextResponse.redirect(url);
    }
  }

  return finish(supabaseResponse);
}

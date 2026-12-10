"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";

// First-party page/click tracking for the admin analytics dashboard — one
// session id per browser tab (sessionStorage, not a long-lived cookie:
// this is meant to capture "visits" and in-visit navigation flow, not
// identify a person across days). Mounted once in the root layout so it
// covers both the marketing site and the logged-in app.
const SESSION_KEY = "pv_analytics_sid";
const CLICK_SELECTOR = 'button, a, [role="button"], [role="link"], input[type="submit"], input[type="button"]';

function getSessionId(): string {
  let id = window.sessionStorage.getItem(SESSION_KEY);
  if (!id) {
    id = crypto.randomUUID();
    window.sessionStorage.setItem(SESSION_KEY, id);
  }
  return id;
}

function send(payload: Record<string, unknown>) {
  const body = JSON.stringify(payload);
  if (navigator.sendBeacon) {
    navigator.sendBeacon("/api/analytics", new Blob([body], { type: "application/json" }));
  } else {
    fetch("/api/analytics", {
      method: "POST",
      body,
      keepalive: true,
      headers: { "Content-Type": "application/json" },
    }).catch(() => {});
  }
}

function labelFor(el: Element): string {
  const aria = el.getAttribute("aria-label");
  if (aria?.trim()) return aria.trim().slice(0, 200);
  const text = el.textContent?.trim().replace(/\s+/g, " ");
  if (text) return text.slice(0, 200);
  return el.tagName.toLowerCase();
}

type CurrentPage = { path: string; enteredAt: number; sent: boolean };

export function AnalyticsTracker() {
  const pathname = usePathname();
  const sessionIdRef = useRef<string>("");
  const currentPageRef = useRef<CurrentPage | null>(null);
  const isFirstPageRef = useRef(true);

  function flushCurrentPage() {
    const page = currentPageRef.current;
    const sessionId = sessionIdRef.current;
    if (!page || page.sent || !sessionId) return;
    page.sent = true;
    send({
      type: "pageview",
      sessionId,
      path: page.path,
      enteredAt: new Date(page.enteredAt).toISOString(),
      durationMs: Math.max(0, Math.round(Date.now() - page.enteredAt)),
    });
  }

  useEffect(() => {
    sessionIdRef.current = getSessionId();

    function onVisibilityOrHide() {
      if (document.visibilityState === "hidden") flushCurrentPage();
    }
    document.addEventListener("visibilitychange", onVisibilityOrHide);
    window.addEventListener("pagehide", flushCurrentPage);

    function onClick(e: MouseEvent) {
      const target = (e.target as HTMLElement | null)?.closest(CLICK_SELECTOR);
      if (!target || !sessionIdRef.current || !currentPageRef.current) return;
      send({
        type: "click",
        sessionId: sessionIdRef.current,
        path: currentPageRef.current.path,
        label: labelFor(target),
      });
    }
    document.addEventListener("click", onClick, true);

    return () => {
      document.removeEventListener("visibilitychange", onVisibilityOrHide);
      window.removeEventListener("pagehide", flushCurrentPage);
      document.removeEventListener("click", onClick, true);
    };
  }, []);

  useEffect(() => {
    if (!pathname) return;
    flushCurrentPage();

    if (isFirstPageRef.current) {
      isFirstPageRef.current = false;
      send({
        type: "session",
        sessionId: sessionIdRef.current,
        landingPath: pathname,
        referrer: document.referrer || null,
      });
    }

    currentPageRef.current = { path: pathname, enteredAt: Date.now(), sent: false };
  }, [pathname]);

  return null;
}

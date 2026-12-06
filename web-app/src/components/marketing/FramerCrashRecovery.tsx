"use client";

import { useEffect } from "react";

const RELOAD_GUARD_KEY = "pv-framer-crash-reload";
const RELOAD_GUARD_WINDOW_MS = 10000;

function isFromFramerBundle(source: unknown): boolean {
  return typeof source === "string" && source.includes("framerusercontent.com");
}

function recoverOnce() {
  const last = Number(sessionStorage.getItem(RELOAD_GUARD_KEY) ?? 0);
  if (Date.now() - last < RELOAD_GUARD_WINDOW_MS) return;
  sessionStorage.setItem(RELOAD_GUARD_KEY, String(Date.now()));
  location.reload();
}

/**
 * Framer's own exported React bundle (framerusercontent.com/.../framer.*.mjs)
 * occasionally throws an uncaught hydration error (seen in dev as minified
 * React error #425) instead of the usual recoverable #418/#422 mismatch —
 * that one isn't caught by Framer's own recovery path, so its whole React
 * root unmounts and the page is left blank below our shared nav. A reload
 * reliably clears it (it's a one-off hydration race, not a persistent
 * state), so do that once automatically rather than leave the page blank.
 */
export function FramerCrashRecovery() {
  useEffect(() => {
    function handleError(e: ErrorEvent) {
      if (isFromFramerBundle(e.filename) || isFromFramerBundle(e.error?.stack)) {
        recoverOnce();
      }
    }
    function handleRejection(e: PromiseRejectionEvent) {
      if (isFromFramerBundle(e.reason?.stack)) {
        recoverOnce();
      }
    }
    window.addEventListener("error", handleError);
    window.addEventListener("unhandledrejection", handleRejection);
    return () => {
      window.removeEventListener("error", handleError);
      window.removeEventListener("unhandledrejection", handleRejection);
    };
  }, []);

  return null;
}

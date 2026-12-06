"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";

/**
 * App-wide "something is loading" feedback for every link/card click, not
 * just the ones Next's own loading.tsx boundaries happen to catch (those
 * only fire when a route segment actually suspends — an already-prefetched
 * page can swap in with zero visual feedback). Mounted in the root layout
 * so it works on marketing pages too, which don't load Tailwind/globals.css
 * — hence the inline styles instead of the existing FullScreenLoadingOverlay.
 */
export function NavigationSpinner() {
  const [visible, setVisible] = useState(false);
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const safetyTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Reset when the route actually finishes changing. Setting state during
  // render (rather than in an effect) is the recommended way to adjust
  // state in response to a prop/route change — it avoids an extra
  // render pass and the "setState in effect" cascading-render pitfall.
  const routeKey = `${pathname}?${searchParams.toString()}`;
  const [lastRouteKey, setLastRouteKey] = useState(routeKey);
  if (lastRouteKey !== routeKey) {
    setLastRouteKey(routeKey);
    if (visible) setVisible(false);
  }

  useEffect(() => {
    if (safetyTimeout.current) clearTimeout(safetyTimeout.current);
  }, [routeKey]);

  useEffect(() => {
    function onClick(e: MouseEvent) {
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const anchor = (e.target as HTMLElement)?.closest("a");
      if (!anchor) return;
      const href = anchor.getAttribute("href");
      if (!href || href.startsWith("#") || href.startsWith("mailto:") || href.startsWith("tel:")) return;
      if (anchor.target && anchor.target !== "_self") return;

      let url: URL;
      try {
        url = new URL(href, window.location.href);
      } catch {
        return;
      }
      if (url.origin !== window.location.origin) return;
      if (url.pathname === window.location.pathname && url.search === window.location.search) return;

      setVisible(true);
      if (safetyTimeout.current) clearTimeout(safetyTimeout.current);
      // Safety net: clear it even if a navigation never completes (a
      // cancelled/replaced transition), instead of staying stuck forever.
      safetyTimeout.current = setTimeout(() => setVisible(false), 8000);
    }

    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, []);

  if (!visible) return null;

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 9999,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: "rgba(255, 255, 255, 0.55)",
        backdropFilter: "blur(1px)",
      }}
    >
      <style>{`
        @keyframes provah-nav-spin { to { transform: rotate(360deg); } }
        @keyframes provah-nav-pulse { 0%, 100% { transform: scale(1); } 50% { transform: scale(1.08); } }
      `}</style>
      <div style={{ position: "relative", width: 72, height: 72 }}>
        <div
          style={{
            position: "absolute",
            inset: 0,
            borderRadius: 9999,
            background:
              "conic-gradient(#6C4CE0 0% 20%, #FF7A30 20% 40%, #161221 40% 60%, #9B80EC 60% 80%, #FFB380 80% 100%)",
            WebkitMask:
              "radial-gradient(farthest-side, transparent calc(100% - 5px), #000 calc(100% - 5px))",
            mask: "radial-gradient(farthest-side, transparent calc(100% - 5px), #000 calc(100% - 5px))",
            animation: "provah-nav-spin 1.6s linear infinite",
          }}
        />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/icon.png"
          alt=""
          width={32}
          height={32}
          style={{
            position: "absolute",
            inset: 0,
            margin: "auto",
            animation: "provah-nav-pulse 2.1s ease-in-out infinite",
          }}
        />
      </div>
    </div>
  );
}

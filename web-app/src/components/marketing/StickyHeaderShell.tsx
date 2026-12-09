"use client";

import { useEffect, useRef, useState } from "react";

const SCROLL_DELTA_THRESHOLD = 4;

/**
 * Pins the marketing header via `position: sticky` and hides it once the
 * visitor has scrolled past the page's second section (the hero's bottom
 * edge, or one viewport height on pages without a hero) — reappearing on
 * any upward scroll, hiding again on the next downward scroll, same as
 * above the threshold it stays put. Measured against scrollY deltas (not
 * direction alone) so trackpad jitter near a dead stop doesn't flicker it.
 */
export function StickyHeaderShell({ children }: { children: React.ReactNode }) {
  const [hidden, setHidden] = useState(false);
  const lastYRef = useRef(0);
  const thresholdRef = useRef<number | null>(null);

  useEffect(() => {
    lastYRef.current = window.scrollY;

    function getThreshold() {
      if (thresholdRef.current !== null) return thresholdRef.current;
      const hero = document.querySelector<HTMLElement>('[data-framer-name="Hero Header"]');
      thresholdRef.current = hero
        ? hero.getBoundingClientRect().bottom + window.scrollY
        : window.innerHeight;
      return thresholdRef.current;
    }

    function onScroll() {
      const y = window.scrollY;
      const delta = y - lastYRef.current;
      if (Math.abs(delta) < SCROLL_DELTA_THRESHOLD) return;

      if (y < getThreshold()) {
        setHidden(false);
      } else {
        setHidden(delta > 0);
      }
      lastYRef.current = y;
    }

    function onResize() {
      thresholdRef.current = null;
    }

    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onResize);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onResize);
    };
  }, []);

  return (
    <div
      style={{
        position: "sticky",
        top: 0,
        zIndex: 20,
        width: "100%",
        background: "#fff",
        borderBottom: "1px solid #ddd",
        transform: hidden ? "translateY(-100%)" : "translateY(0)",
        transition: "transform 220ms ease",
      }}
    >
      {children}
    </div>
  );
}

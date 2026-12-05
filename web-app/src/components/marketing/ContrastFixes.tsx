"use client";

import { useEffect } from "react";

type Rgb = [number, number, number];

function parseRgb(value: string): Rgb | null {
  const match = value.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);
  return match ? [Number(match[1]), Number(match[2]), Number(match[3])] : null;
}

function effectiveBackground(el: Element): Rgb {
  let node: Element | null = el.parentElement;
  while (node) {
    const bg = getComputedStyle(node).backgroundColor;
    const rgb = parseRgb(bg);
    if (rgb && bg !== "rgba(0, 0, 0, 0)") return rgb;
    node = node.parentElement;
  }
  return [255, 255, 255];
}

function isSameColor(a: Rgb, b: Rgb) {
  return Math.abs(a[0] - b[0]) < 12 && Math.abs(a[1] - b[1]) < 12 && Math.abs(a[2] - b[2]) < 12;
}

function fixInvisibleCheckmarks() {
  document.querySelectorAll("p").forEach((el) => {
    if (el.children.length > 0 || el.textContent?.trim() !== "✓") return;
    const fg = parseRgb(getComputedStyle(el).color);
    if (!fg) return;
    const bg = effectiveBackground(el);
    if (!isSameColor(fg, bg)) return;
    const luminance = (0.2126 * bg[0] + 0.7152 * bg[1] + 0.0722 * bg[2]) / 255;
    (el as HTMLElement).style.color = luminance > 0.5 ? "#161616" : "#ffffff";
  });
}

/**
 * The "Always free, no catch" row of the plan-comparison table has a typo'd
 * "3" (copy-pasted from the "Tracks included" row above it) in its
 * Multi-Track column instead of the checkmark every other cell in that row
 * uses. Scoped to that one row by its label text so it can't touch the
 * legitimate "3" in "Tracks included".
 */
function fixMisplacedTrackCount() {
  document.querySelectorAll('[data-framer-name="Feature Row"]').forEach((row) => {
    const cells = Array.from(row.querySelectorAll("p"));
    if (cells[0]?.textContent?.trim() !== "Always free, no catch") return;
    cells.slice(1).forEach((cell) => {
      if (cell.textContent?.trim() === "3") cell.textContent = "✓";
    });
  });
}

/**
 * The "Pick a field" card headings share a text-layer class (.framer-1fjwiqi)
 * whose `white-space: pre` never lets long headings like "Solve real
 * financial problems" wrap, so they run past the card's edge. A stylesheet
 * override gets re-asserted away by Framer's own re-injected CSS after
 * hydration, so this forces it inline instead, which nothing can out-rank.
 */
function fixOverflowingCardHeadings() {
  document.querySelectorAll<HTMLElement>(".framer-1fjwiqi").forEach((el) => {
    if (el.style.whiteSpace === "normal") return;
    el.style.whiteSpace = "normal";
    el.style.width = "100%";
    el.style.maxWidth = "100%";
    el.style.overflowWrap = "break-word";
    const p = el.querySelector<HTMLElement>("p");
    if (p) {
      p.style.whiteSpace = "normal";
      p.style.overflowWrap = "break-word";
    }
  });
}

/**
 * All the fixes above patch Framer-exported markup after the page loads.
 * Framer's own client hydration keeps reconciling and replacing these DOM
 * subtrees asynchronously after mount, which undoes a one-shot patch — same
 * reason FooterFixes keeps its observer running for the component's whole
 * lifetime instead of disconnecting after the first match.
 */
export function ContrastFixes() {
  useEffect(() => {
    function run() {
      fixInvisibleCheckmarks();
      fixMisplacedTrackCount();
      fixOverflowingCardHeadings();
    }

    run();
    const observer = new MutationObserver(run);
    observer.observe(document.body, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, []);

  return null;
}

"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

const BROKEN_CTA_SELECTOR =
  ".framer-24ono9-container, .framer-14hoj26-container";

// Buttons that already render correctly but whose Framer "page link" target
// needs to be swapped for a real route — no visual replacement needed, just
// redirect the click.
const REDIRECT_ONLY_SELECTOR = ".framer-akfuzt-container";

// "Pick a field" cards: all three compile to the same internal Framer page
// link, so every card currently lands on the same unfiltered page. Route
// each one to the real showcase, pre-filtered to its own field.
const FIELD_CARD_TARGETS: Record<string, string> = {
  "framer-csenny-container": "/showcase?field=Engineering%20%26%20Technology",
  "framer-gblpw7-container": "/showcase?field=Health%20%26%20Medicine",
  "framer-1pd932a-container": "/showcase?field=Finance%20%26%20Accounting",
};

export function HomeFixes() {
  const router = useRouter();

  useEffect(() => {
    function intercept(e: Event) {
      const redirectOnlyTarget = (e.target as HTMLElement)?.closest(
        REDIRECT_ONLY_SELECTOR,
      );
      if (redirectOnlyTarget) {
        e.preventDefault();
        e.stopPropagation();
        e.stopImmediatePropagation();
        if (e.type === "click") router.push("/signup");
        return;
      }

      const fieldCardEl = (e.target as HTMLElement)?.closest(
        Object.keys(FIELD_CARD_TARGETS)
          .map((c) => `.${c}`)
          .join(", "),
      );
      if (fieldCardEl) {
        const matchedClass = Object.keys(FIELD_CARD_TARGETS).find((c) =>
          fieldCardEl.classList.contains(c),
        );
        e.preventDefault();
        e.stopPropagation();
        e.stopImmediatePropagation();
        if (e.type === "click" && matchedClass) {
          router.push(FIELD_CARD_TARGETS[matchedClass]);
        }
        return;
      }

      const target = (e.target as HTMLElement)?.closest(BROKEN_CTA_SELECTOR);
      if (!target) return;
      e.preventDefault();
      e.stopPropagation();
      e.stopImmediatePropagation();
      if (e.type === "click") router.push("/signup");
    }

    document.addEventListener("pointerdown", intercept, true);
    document.addEventListener("mousedown", intercept, true);
    document.addEventListener("click", intercept, true);
    return () => {
      document.removeEventListener("pointerdown", intercept, true);
      document.removeEventListener("mousedown", intercept, true);
      document.removeEventListener("click", intercept, true);
    };
  }, [router]);

  useEffect(() => {
    // "Join Waitlist" is a Framer component instance — its text lives inside
    // the compiled Framer JS bundle, not this page's exported HTML, so it
    // can't be edited at the source. Patch it in the DOM instead, same as
    // every other Framer-hydration-reconciled fix on this page.
    const TEXT_REPLACEMENTS: Record<string, string> = {
      "Join Waitlist": "Free Collaboration",
      "No fees. No gatekeeping.": "Trusted by students and professionals",
      "professionals choose": "professionals and students choose",
      "Why professionals choose Provah": "Why professionals and students choose Provah",
      "The stuff that matters once you've found a project worth watching.":
        "The stuff that matters once you've found a project worth watching, or a professional worth meeting.",
      "Reach out on your time": "Direct messages, no middleman",
      "Message a student directly whenever a project catches your eye. No scheduling, no middleman.":
        "Professionals message students directly the moment a project catches their eye. Students hear from real industry people, not recruiters.",
      "Platform fees for students": "Projects expected",
    };

    // The circular "Pros welcome" stamp and the hero ribbon that should read
    // "Free Collaboration" both trace back to the same Framer badge
    // component, defaulting to the same placeholder copy ("Join Waitlist")
    // until each instance's own override text is applied. On some loads
    // Framer's hydration fails to apply the circular stamp's override in
    // time (sometimes on the very first synchronous run, before the
    // override even lands), so this pass catches literal "Join Waitlist"
    // there and wrongly stamps it with the ribbon's replacement text.
    // Rather than just skip it once, actively correct it every pass, since
    // the bad text can already be baked in by the time this runs.
    //
    // Identified geometrically (a roughly square box whose border-radius is
    // at least half its width — i.e. rendered fully round) rather than by
    // container class: this component's class hashes turned out to be
    // reused by an unrelated, zero-size leftover nav fragment elsewhere in
    // the page, so matching by class name alone was matching the wrong
    // element. Scoped to the hero header region so it can't touch some
    // other circular element (an avatar, say) elsewhere on the page.
    function findHeroCircle(el: Element, maxDepth = 20): HTMLElement | null {
      // "Hero Header" has shown up at inconsistent depths across reloads (on
      // one load the nearest named ancestor within a shallow scan was
      // "Main Wrapper" instead), so don't gate on finding it at all — a
      // badge-sized perfect circle positioned in the hero's top-right corner
      // (where this is the only such element on the page) is distinctive
      // enough on its own.
      let node: Element | null = el;
      for (let i = 0; i < maxDepth && node; i++) {
        const rect = node.getBoundingClientRect();
        if (
          rect.width > 40 &&
          rect.width < 300 &&
          Math.abs(rect.width - rect.height) < 4 &&
          rect.top < 500 &&
          rect.left > window.innerWidth * 0.5
        ) {
          const radius = parseFloat(getComputedStyle(node).borderRadius);
          if (!Number.isNaN(radius) && radius >= rect.width / 2 - 2) return node as HTMLElement;
        }
        node = node.parentElement;
      }
      return null;
    }

    function run() {
      document.querySelectorAll("p, div, span, h1, h2, h3").forEach((el) => {
        if (el.children.length > 0) return;
        const text = el.textContent?.trim() ?? "";
        const circle = findHeroCircle(el);
        if (circle) {
          // The badge's own text rendering isn't plain DOM text we can
          // reliably patch — its wrap point comes from internal Framer
          // state set at mount, so editing textContent (even with an
          // explicit line break) doesn't change what's painted. Hide
          // Framer's text node and draw our own centered label over the
          // circle instead, once per circle (guarded on the circle itself,
          // since both of its duplicate text nodes reach this branch).
          (el as HTMLElement).style.display = "none";
          if (circle.dataset.provahBadgeOverlay !== "true") {
            circle.dataset.provahBadgeOverlay = "true";
            circle.style.position = "relative";
            const overlay = document.createElement("div");
            overlay.innerHTML = "PROS<br/>WELCOME";
            overlay.style.cssText =
              "position:absolute;inset:0;display:flex;align-items:center;justify-content:center;text-align:center;font-family:'Space Mono',monospace;font-weight:700;font-size:13px;line-height:1.4;color:#6C4CE0;letter-spacing:0.02em;pointer-events:none;";
            circle.appendChild(overlay);
          }
          return;
        }
        const replacement = TEXT_REPLACEMENTS[text];
        if (replacement) el.textContent = replacement;
      });

      // Same instability can also leave BOTH hero ribbons showing their
      // shared default copy ("Student-built") instead of one of them having
      // been overridden to "Free Collaboration" — i.e. the override above
      // never even saw the literal "Join Waitlist" text to replace. Detect
      // that structurally: if two visible ribbons share the placeholder
      // text, the lower one (by rendered position) is the one meant to read
      // "Free Collaboration".
      const ribbons = Array.from(document.querySelectorAll<HTMLElement>("p.framer-text"))
        .filter((p) => p.textContent?.trim() === "★ Student-built" && p.getClientRects().length > 0);
      if (ribbons.length > 1) {
        const lowest = ribbons.sort(
          (a, b) => a.getBoundingClientRect().top - b.getBoundingClientRect().top,
        )[ribbons.length - 1];
        lowest.textContent = "Free Collaboration";
      }

      // At narrower hero widths the "Student-built" ribbon and the circular
      // "Pros welcome" stamp (both absolutely positioned with fixed pixel
      // offsets, not ones that scale down with the shrinking hero image)
      // close in on each other and overlap. Rather than chase the exact
      // breakpoint, just detect the actual overlap and nudge the circle
      // clear of it — self-correcting regardless of viewport width.
      const topLeftRibbon = ribbons.find((p) => p.textContent?.trim() === "★ Student-built");
      const heroCircle = document.querySelector<HTMLElement>('[data-provah-badge-overlay="true"]');
      // Measured and applied exactly once: re-measuring after our own shift
      // is already applied uses that shifted position as the new baseline
      // (getBoundingClientRect reflects it), which made this oscillate —
      // each pass "corrected" relative to an already-corrected position
      // instead of the natural, unshifted layout. Nudged via margin-top,
      // not transform — this element also carries its own decorative
      // `rotate(...)` from Framer, re-applied on reconciliation, which
      // fighting over the same `transform` property kept clobbering.
      if (topLeftRibbon && heroCircle && heroCircle.dataset.provahNudged !== "true") {
        const ribbonBox = topLeftRibbon.getBoundingClientRect();
        const circleBox = heroCircle.getBoundingClientRect();
        const overlapX = Math.min(ribbonBox.right, circleBox.right) - Math.max(ribbonBox.left, circleBox.left);
        const overlapY = Math.min(ribbonBox.bottom, circleBox.bottom) - Math.max(ribbonBox.top, circleBox.top);
        if (overlapX > 0 && overlapY > 0) {
          heroCircle.dataset.provahNudged = "true";
          heroCircle.style.marginTop = `-${overlapY + 12}px`;
        }
      }

      // The stat's value renders as an animated ring-shaped counter graphic,
      // not text, so there's no "0" to replace with a replacement string.
      // All four stats share the same component class, so scope the swap to
      // just this one card (found via its now-renamed label) instead of
      // targeting the class globally.
      const label = Array.from(document.querySelectorAll("p")).find(
        (p) => p.children.length === 0 && p.textContent?.trim() === "Projects expected",
      );
      const card = label?.parentElement?.parentElement;
      const ring = card?.querySelector<HTMLElement>(".framer-944e5j-container");
      if (ring && ring.dataset.provahStatFixed !== "true") {
        ring.dataset.provahStatFixed = "true";
        ring.style.display = "flex";
        ring.style.alignItems = "center";
        Array.from(ring.children).forEach((child) => {
          (child as HTMLElement).style.display = "none";
        });
        const value = document.createElement("span");
        value.textContent = "1K+";
        value.style.cssText =
          "font-family:'Unbounded', sans-serif;font-weight:700;font-size:40px;color:#FF7A30;line-height:1;";
        ring.appendChild(value);
      }

      // The hero's avatar stack (.framer-1t90dvz) crammed 3 overlapping
      // circular initials ("AI"/"MJ"/"SO") plus a "+3" badge into ~93px via
      // Framer's own absolute positioning — cropping each school's crest
      // into a circle and overlapping them wasn't readable, and there was
      // nowhere to add the other 3 schools without the same problem. Hide
      // that stack entirely and render our own plain, non-overlapping,
      // six-logo row in its place instead of trying to keep patching it.
      const stack = document.querySelector<HTMLElement>(".framer-1t90dvz");
      if (stack && stack.dataset.provahLogosReplaced !== "true") {
        const textSibling = stack.nextElementSibling as HTMLElement | null;
        if (textSibling?.textContent?.includes("Trusted by")) {
          stack.dataset.provahLogosReplaced = "true";
          stack.style.display = "none";

          const UNIVERSITY_LOGOS: { name: string; src: string }[] = [
            { name: "KNUST", src: "/images/universities/knust.jpg" },
            { name: "Ashesi University", src: "/images/universities/ashesi.png" },
            { name: "University of Ghana", src: "/images/universities/ug.png" },
            { name: "University of Cape Coast", src: "/images/universities/ucc.png" },
            { name: "University for Development Studies", src: "/images/universities/uds.png" },
            { name: "Accra Technical University", src: "/images/universities/atu.png" },
          ];
          const row = document.createElement("div");
          row.style.cssText =
            "display:flex;align-items:center;flex-wrap:wrap;gap:8px;margin-right:14px;";
          for (const school of UNIVERSITY_LOGOS) {
            const badge = document.createElement("img");
            badge.src = school.src;
            badge.alt = school.name;
            badge.title = school.name;
            badge.style.cssText =
              "height:40px;width:auto;max-width:64px;object-fit:contain;border-radius:8px;background:#fff;border:1px solid rgba(22,18,22,0.1);padding:3px;";
            row.appendChild(badge);
          }
          stack.parentElement?.insertBefore(row, stack);
        }
      }
    }

    run();
    const observer = new MutationObserver(run);
    observer.observe(document.body, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, []);

  return (
    <style>{`
      .framer-24ono9-container,
      .framer-14hoj26-container {
        position: relative;
        cursor: pointer;
      }
      .framer-24ono9-container > a,
      .framer-14hoj26-container > a {
        visibility: hidden !important;
        pointer-events: none !important;
      }
      .framer-24ono9-container::after,
      .framer-14hoj26-container::after {
        content: "Sign Up Free";
        position: absolute;
        inset: 0;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        font-family: 'Space Mono', monospace;
        font-weight: 700;
        line-height: 1;
        text-transform: uppercase;
        font-size: 14px;
        letter-spacing: 0.03em;
        border-radius: 999px;
        border: 3px solid #161616;
        background: #FFA800;
        color: #161616;
        box-shadow: 6px 6px 0 #161616;
        pointer-events: none;
      }
      .framer-csenny-container,
      .framer-gblpw7-container,
      .framer-1pd932a-container {
        cursor: pointer;
      }
      .framer-e9ndc6 img {
        display: none !important;
      }
      /* "What students are building" and "Meet a few of our students":
         Framer's own hydration for these two sections crashes on first
         paint, then recovers moments later showing stale placeholder
         content (stock photos, fake project cards) from the tutoring
         template this site was cloned from. HomeDynamicSectionsFix
         renders the real replacement — hide the native one whenever it
         eventually mounts, by its stable data-framer-name. */
      [data-framer-name="Showcase"],
      [data-framer-name="Our Teachers"] {
        display: none !important;
      }
      .framer-e9ndc6 [data-framer-background-image-wrapper] {
        background-image: url('/images/home-hero.jpg');
        background-size: cover;
        background-position: center;
      }
      /* "Why we built Provah" cards: each used a leftover stock photo of a
         person (from the tutoring template this site was cloned from) as
         its "image" — swap each for a plain brand-color tile with a
         centered icon instead. */
      .framer-13os3z3-container img,
      .framer-1lgttf6-container img,
      .framer-kxp0nb-container img {
        display: none !important;
      }
      .framer-13os3z3-container [data-framer-background-image-wrapper],
      .framer-1lgttf6-container [data-framer-background-image-wrapper],
      .framer-kxp0nb-container [data-framer-background-image-wrapper] {
        background-size: 56px !important;
        background-repeat: no-repeat !important;
        background-position: center !important;
      }
      .framer-13os3z3-container,
      .framer-1lgttf6-container,
      .framer-kxp0nb-container {
        /* This wrapper is the same exact box as the rounded white/colored
           card sitting inside it. With the stock photo removed it no
           longer fills that box, so its own square corners peeked out past
           the card's rounded ones — clip it to match. */
        border-radius: 20px !important;
        overflow: hidden !important;
      }
      .framer-13os3z3-container {
        background-color: #6C4CE0 !important;
      }
      .framer-13os3z3-container [data-framer-background-image-wrapper] {
        background-color: #6C4CE0 !important;
        background-image: url("data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A//www.w3.org/2000/svg%22%20width%3D%2224%22%20height%3D%2224%22%20viewBox%3D%220%200%2024%2024%22%20fill%3D%22none%22%20stroke%3D%22white%22%20stroke-width%3D%222%22%20stroke-linecap%3D%22round%22%20stroke-linejoin%3D%22round%22%3E%3Ccircle%20cx%3D%2212%22%20cy%3D%2212%22%20r%3D%2210%22/%3E%3Ccircle%20cx%3D%2212%22%20cy%3D%2212%22%20r%3D%226%22/%3E%3Ccircle%20cx%3D%2212%22%20cy%3D%2212%22%20r%3D%222%22/%3E%3C/svg%3E") !important;
      }
      .framer-1lgttf6-container {
        background-color: #FF7A30 !important;
      }
      .framer-1lgttf6-container [data-framer-background-image-wrapper] {
        background-color: #FF7A30 !important;
        background-image: url("data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A//www.w3.org/2000/svg%22%20width%3D%2224%22%20height%3D%2224%22%20viewBox%3D%220%200%2024%2024%22%20fill%3D%22none%22%20stroke%3D%22white%22%20stroke-width%3D%222%22%20stroke-linecap%3D%22round%22%20stroke-linejoin%3D%22round%22%3E%3Crect%20width%3D%2220%22%20height%3D%225%22%20x%3D%222%22%20y%3D%223%22%20rx%3D%221%22/%3E%3Cpath%20d%3D%22M4%208v11a2%202%200%200%200%202%202h12a2%202%200%200%200%202-2V8%22/%3E%3Cpath%20d%3D%22M10%2012h4%22/%3E%3C/svg%3E") !important;
      }
      .framer-kxp0nb-container {
        background-color: #161221 !important;
      }
      .framer-kxp0nb-container [data-framer-background-image-wrapper] {
        background-color: #161221 !important;
        background-image: url("data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A//www.w3.org/2000/svg%22%20width%3D%2224%22%20height%3D%2224%22%20viewBox%3D%220%200%2024%2024%22%20fill%3D%22none%22%20stroke%3D%22white%22%20stroke-width%3D%222%22%20stroke-linecap%3D%22round%22%20stroke-linejoin%3D%22round%22%3E%3Ccircle%20cx%3D%2212%22%20cy%3D%2212%22%20r%3D%2210%22/%3E%3Cpath%20d%3D%22m16.24%207.76-1.804%205.411a2%202%200%200%201-1.265%201.265L7.76%2016.24l1.804-5.411a2%202%200%200%201%201.265-1.265z%22/%3E%3C/svg%3E") !important;
      }
      /* Mentors & Investors pricing card: checkmarks are purple-on-purple
         (same token as the card background), so they're invisible. Force
         them white to match the rest of that card's text. */
      .framer-10xgs2x-container .framer-f9wb8t p,
      .framer-10xgs2x-container .framer-1ra83wk p,
      .framer-10xgs2x-container .framer-8a6x1k p,
      .framer-10xgs2x-container .framer-eshmxw p {
        color: #ffffff !important;
      }
    `}</style>
  );
}

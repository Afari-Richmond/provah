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

// Single buttons whose Framer internal page-link target doesn't match what
// the button actually says. Editing the exported HTML's href isn't enough
// for these — Framer's own hydration runtime re-resolves the link from its
// bundled page-link table and overwrites it right back (confirmed: the
// rendered href became "./tracks" even after the static file was fixed to
// say "/showcase"), so the click has to be intercepted instead.
const SINGLE_TARGET_REDIRECTS: Record<string, string> = {
  // Hero's "Browse projects →" — pointed at the internal "Tracks" (Pick a
  // field) page instead of the actual project listing.
  "framer-z7tt1d-container": "/showcase",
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

      const singleTargetEl = (e.target as HTMLElement)?.closest(
        Object.keys(SINGLE_TARGET_REDIRECTS)
          .map((c) => `.${c}`)
          .join(", "),
      );
      if (singleTargetEl) {
        const matchedClass = Object.keys(SINGLE_TARGET_REDIRECTS).find((c) =>
          singleTargetEl.classList.contains(c),
        );
        e.preventDefault();
        e.stopPropagation();
        e.stopImmediatePropagation();
        if (e.type === "click" && matchedClass) {
          router.push(SINGLE_TARGET_REDIRECTS[matchedClass]);
        }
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
      //
      // The top-offset bound existed to scope this to the hero and nothing
      // further down the page, but it was tuned against the desktop layout
      // (everything fits above 500px there) — on mobile the headline/body
      // text and nav stack above the hero image, pushing this same badge
      // down past ~770px, so at the old threshold it was never found and
      // sat there with Framer's wrapped "Free Collaboration" text visibly
      // overflowing the circle. Below Framer's own ~810px mobile breakpoint,
      // allow a much deeper scan — verified against the live page that this
      // doesn't pick up anything else circular further down either layout.
      const topLimit = window.innerWidth < 810 ? 1500 : 500;
      let node: Element | null = el;
      for (let i = 0; i < maxDepth && node; i++) {
        const rect = node.getBoundingClientRect();
        if (
          rect.width > 40 &&
          rect.width < 300 &&
          Math.abs(rect.width - rect.height) < 4 &&
          rect.top < topLimit &&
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
          // This badge doesn't earn its keep visually (and its own text
          // rendering isn't plain DOM text we can patch anyway — its wrap
          // point comes from internal Framer state set at mount, not
          // anything editable here) — just hide the whole circle.
          (el as HTMLElement).style.display = "none";
          circle.style.display = "none";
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

          // A slow, continuous marquee rather than a static row: an
          // overflow-hidden viewport with a track holding the logo set
          // twice back to back, animated left by exactly one set's width
          // (-50%) so the loop point is seamless.
          const viewport = document.createElement("div");
          viewport.className = "provah-logo-marquee-viewport";

          const track = document.createElement("div");
          track.className = "provah-logo-marquee-track";

          for (let rep = 0; rep < 2; rep++) {
            for (const school of UNIVERSITY_LOGOS) {
              const badge = document.createElement("img");
              badge.src = school.src;
              badge.alt = rep === 0 ? school.name : "";
              badge.title = school.name;
              badge.setAttribute("aria-hidden", rep === 0 ? "false" : "true");
              badge.className = "provah-logo-marquee-badge";
              track.appendChild(badge);
            }
          }
          viewport.appendChild(track);
          stack.parentElement?.insertBefore(viewport, stack);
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
      @keyframes provah-logo-marquee {
        from { transform: translateX(0); }
        to { transform: translateX(-50%); }
      }
      .provah-logo-marquee-viewport {
        overflow: hidden;
        width: 260px;
        margin-right: 14px;
      }
      .provah-logo-marquee-track {
        display: flex;
        align-items: center;
        gap: 8px;
        width: max-content;
        animation: provah-logo-marquee 40s linear infinite;
      }
      .provah-logo-marquee-badge {
        height: 40px;
        width: auto;
        max-width: 64px;
        object-fit: contain;
        border-radius: 8px;
        background: #fff;
        border: 1px solid rgba(22, 18, 22, 0.1);
        padding: 3px;
        flex-shrink: 0;
      }
      @media (prefers-reduced-motion: reduce) {
        .provah-logo-marquee-track {
          animation: none;
        }
      }
      /* Below Framer's own "Mobile" breakpoint for this page (max-width:
         809.98px), the "Social Review" row (.framer-1alzme6) that holds the
         logo marquee and the "Trusted by..." caption is a non-wrapping flex
         row — our fixed-width marquee next to that caption text no longer
         leaves the caption enough room and the row overflows/squishes.
         Letting it wrap, and narrowing the marquee, keeps both legible. */
      @media (max-width: 809.98px) {
        .framer-1alzme6 {
          flex-wrap: wrap;
          justify-content: center;
          row-gap: 8px;
        }
        .provah-logo-marquee-viewport {
          width: 200px;
          margin-right: 0;
        }
        .provah-logo-marquee-badge {
          height: 32px;
        }
      }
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

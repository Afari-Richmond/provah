"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

const CONSOLIDATED_MARKER = "data-provah-footer-line";

export function FooterFixes() {
  const router = useRouter();

  useEffect(() => {
    // The footer's "Categories" link still carries Framer's internal
    // "Tracks" page-link target (same root cause as the hero's "Browse
    // projects" button in HomeFixes.tsx) — a real full-page hit to /tracks
    // that only resolves to /categories via the server-side redirect in
    // next.config.ts. Framer's hydration re-resolves and overwrites the
    // href right back even after editing the exported HTML, so intercept
    // the click instead of patching the href.
    function onClick(e: MouseEvent) {
      const anchor = (e.target as HTMLElement | null)?.closest("a");
      const href = anchor?.getAttribute("href") ?? "";
      if (href !== "/tracks" && !href.startsWith("/tracks/") && href !== "./tracks" && !href.startsWith("./tracks/")) {
        return;
      }
      e.preventDefault();
      e.stopPropagation();
      e.stopImmediatePropagation();
      router.push("/categories");
    }
    document.addEventListener("click", onClick, true);

    function run() {
      // Swap the footer wordmark for the current logo, on both the
      // desktop and mobile Framer variants.
      const logos = document.querySelectorAll<HTMLImageElement>(
        'img[src*="Z5sWa5sGK5nkEP5Yomtqjzd09Q"], img[src*="provah-logo-white"]',
      );
      logos.forEach((img) => {
        img.src = "/images/provah-logo-white.png";
        img.width = 148;
        // The old wordmark's fixed-width ancestor container (90px) crops
        // the new, wider logo via object-fit: cover — widen it to match.
        const sizedAncestor = img.closest<HTMLElement>(
          '[class*="framer-"][style*="width: 90px"], [class*="framer-"][style*="width:90px"]',
        );
        if (sizedAncestor) sizedAncestor.style.width = "148px";
        let el: HTMLElement | null = img.parentElement;
        for (let i = 0; i < 4 && el; i++, el = el.parentElement) {
          const w = getComputedStyle(el).width;
          if (w === "90px") {
            el.style.width = "148px";
            break;
          }
        }
      });

      // The top nav was relabeled from "Showcase" to "Discover" (same /showcase
      // route) a while back — the footer's copy of this same link, on both
      // breakpoint variants, never got the same treatment.
      document.querySelectorAll<HTMLAnchorElement>("a").forEach((a) => {
        if (a.textContent?.trim() !== "SHOWCASE" || !a.getAttribute("href")?.includes("showcase")) return;
        // Rewrite the innermost text node rather than `a.textContent`, which
        // would blow away the Framer-generated <p> wrapper that carries this
        // link's color (an inline CSS variable) — losing it left this one
        // link a different color from its still-intact sibling nav links.
        const textEl = a.querySelector("p") ?? a;
        textEl.textContent = "DISCOVER";
      });

      // The reference footer (beam-template.framer.website) keeps everything
      // — legal links, copyright, agency credit — on a single centered line
      // instead of stacking them. Rebuild the copyright paragraph in place
      // to match: Privacy · Terms · <original copyright text> · credit.
      const nodes = Array.from(document.querySelectorAll("p")).filter(
        (p) => p.textContent?.includes("Built by students"),
      );
      for (const p of nodes) {
        if (p.hasAttribute(CONSOLIDATED_MARKER)) continue;
        p.setAttribute(CONSOLIDATED_MARKER, "true");

        const copyrightText = p.textContent ?? "";
        p.textContent = "";
        p.style.textAlign = "center";

        const linkStyle = "text-decoration:underline;color:#FF7A30;";

        const privacy = document.createElement("a");
        privacy.href = "/privacy";
        privacy.textContent = "Privacy";
        privacy.style.cssText = linkStyle;

        const terms = document.createElement("a");
        terms.href = "/terms";
        terms.textContent = "Terms";
        terms.style.cssText = linkStyle;

        const contact = document.createElement("a");
        contact.href = "/contact";
        contact.textContent = "Contact";
        contact.style.cssText = linkStyle;

        const credit = document.createElement("a");
        credit.href = "https://www.designbalcony.com";
        credit.target = "_blank";
        credit.rel = "noopener noreferrer";
        credit.textContent = "Design Balcony";
        credit.style.cssText = linkStyle;

        p.append(privacy, " · ", terms, " · ", contact, " · ", copyrightText, " · UI design powered by ", credit);
      }
    }

    // Framer's own client-side hydration keeps reconciling and replacing
    // the footer's DOM subtree asynchronously after mount, which undoes a
    // one-shot patch — keep this observer running for the component's
    // whole lifetime instead of disconnecting after the first match.
    const observer = new MutationObserver(run);
    run();
    observer.observe(document.body, { childList: true, subtree: true });
    return () => {
      observer.disconnect();
      document.removeEventListener("click", onClick, true);
    };
  }, [router]);

  return null;
}

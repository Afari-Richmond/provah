"use client";

import { useEffect } from "react";

const MARKER = "data-provah-pre-footer-cta";

/**
 * Modeled on the "Save your kid's spot" band the beam-template.framer.website
 * reference site puts directly above its footer. Framer's own hydration
 * keeps reconciling the page after mount, so — same as FooterFixes — this
 * runs on a persistent MutationObserver instead of a one-shot insert.
 */
export function PreFooterCta() {
  useEffect(() => {
    function findFooterSections(): HTMLElement[] {
      // Framer bakes a separate copy of the page per breakpoint (desktop/
      // tablet/mobile variants toggled by CSS, not removed from the DOM), so
      // there can be more than one footer instance to attach before.
      const copyrights = Array.from(document.querySelectorAll("p")).filter((p) =>
        p.textContent?.includes("Built by students"),
      );
      const sections: HTMLElement[] = [];
      for (const copyright of copyrights) {
        let el: HTMLElement | null = copyright as HTMLElement;
        for (let i = 0; i < 8 && el; i++) {
          const bg = getComputedStyle(el).backgroundColor;
          if (bg !== "rgba(0, 0, 0, 0)" && bg !== "transparent") {
            sections.push(el);
            break;
          }
          el = el.parentElement;
        }
      }
      return sections;
    }

    function run() {
      for (const footer of findFooterSections()) {
        if (!footer.parentElement) continue;
        if (footer.previousElementSibling?.hasAttribute(MARKER)) continue;
        insertCtaBefore(footer);
      }
    }

    function insertCtaBefore(footer: HTMLElement) {
      const parent = footer.parentElement;
      if (!parent) return;
      const section = document.createElement("section");
      section.setAttribute(MARKER, "true");
      section.style.cssText =
        "background:#fff;padding:96px 32px;text-align:center;border-top:1px solid #E5E5E5;";
      section.innerHTML = `
        <span style="display:inline-flex;align-items:center;gap:10px;font-family:'Space Mono', monospace;font-size:13px;font-weight:700;letter-spacing:0.05em;text-transform:uppercase;color:#161616;">
          <span style="width:12px;height:12px;background:#FF7A30;flex-shrink:0;"></span>
          Submit now
        </span>
        <h2 style="margin:16px auto 0;max-width:640px;font-family:'Unbounded', sans-serif;font-weight:700;font-size:clamp(28px,4vw,40px);line-height:1.25;color:#161216;">
          Your final year project shouldn't
          <span style="position:relative;display:inline-block;">
            end with a grade.
            <svg aria-hidden="true" viewBox="0 0 220 20" style="position:absolute;left:-4px;right:-4px;bottom:-6px;width:calc(100% + 8px);height:16px;">
              <path d="M4 12c40-8 160-8 212 2" stroke="#FF7A30" stroke-width="7" stroke-linecap="round" fill="none"/>
            </svg>
          </span>
        </h2>
        <p style="margin:24px auto 0;max-width:520px;font-family:'Space Grotesk', sans-serif;font-size:16px;line-height:1.6;color:rgba(22,18,22,0.6);">
          It takes minutes to submit, and every project is reviewed within days.
          No fees, no gatekeeping, ever.
        </p>
        <a href="/projects/new" style="display:inline-flex;align-items:center;gap:8px;margin-top:32px;padding:16px 32px;border-radius:999px;border:3px solid #161216;background:#FFA800;color:#161216;box-shadow:6px 6px 0 #161216;text-decoration:none;font-family:'Space Mono', monospace;font-weight:700;font-size:14px;text-transform:uppercase;letter-spacing:0.03em;">
          Submit your project
        </a>
      `;

      parent.insertBefore(section, footer);
    }

    run();
    const observer = new MutationObserver(run);
    observer.observe(document.body, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, []);

  return null;
}

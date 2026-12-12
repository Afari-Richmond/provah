"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { PublicProjectCard } from "@/components/marketing/showcase/PublicProjectCard";
import { getAvatarUrl } from "@/lib/avatar";
import type { Project } from "@/lib/types";

const MARKER = "data-provah-dynamic-sections";

/**
 * Framer's own compiled runtime fails to hydrate the "What students are
 * building" and "Meet a few of our students" sections on this page (a
 * pre-existing responsive-variant hydration crash inside its bundle,
 * confirmed present even in the untouched original export). React's
 * Suspense boundary "recovers" by discarding the server-rendered DOM for
 * that subtree and doing a fresh client-only render — which wipes out
 * anything inserted as a child of it, even moments after insertion.
 *
 * So this never inserts into Framer's tree at all: it appends its own
 * container directly to <body> (a node neither React instance owns) and
 * absolutely-positions it over the gap, while pushing the next real
 * section down by the same height via a self-healing margin-top (applied
 * on every observed mutation, since Framer's retries can reset it).
 */
export function HomeDynamicSectionsFix({ projects }: { projects: Project[] }) {
  const [host, setHost] = useState<HTMLDivElement | null>(null);
  const anchorRef = useRef<HTMLElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    function findAnchor(): HTMLElement | null {
      // Matched by prefix, not an exact string — this copy has already
      // drifted once ("Why professionals choose Provah" -> "...and
      // students choose Provah") and silently broke this entire anchor
      // match when it did, since the whole component no-ops when the
      // anchor isn't found.
      const heading = Array.from(document.querySelectorAll("*")).find(
        (el) =>
          el.children.length === 0 &&
          el.textContent?.trim().startsWith("Why professionals"),
      );
      if (!heading) return null;
      let el: HTMLElement | null = heading as HTMLElement;
      for (let i = 0; i < 6 && el; i++) {
        const parent: HTMLElement | null = el.parentElement;
        if (!parent) break;
        const bg = getComputedStyle(parent).backgroundColor;
        if (bg.startsWith("rgb(2")) return parent;
        el = parent;
      }
      return null;
    }

    function reposition() {
      const container = containerRef.current;
      const anchor = anchorRef.current;
      if (!container || !anchor) return;
      // The anchor's own measured position already includes whatever
      // marginTop we previously applied to it — subtract that back out
      // first, or each tick compounds the margin and the gap drifts
      // further down the page forever.
      const currentMargin = parseFloat(anchor.style.marginTop || "0");
      const rect = anchor.getBoundingClientRect();
      const naturalTop = rect.top + window.scrollY - currentMargin;
      container.style.top = `${naturalTop}px`;
      anchor.style.marginTop = `${container.offsetHeight}px`;
    }

    function run() {
      const anchor = findAnchor();
      if (!anchor) return;
      anchorRef.current = anchor;

      if (!containerRef.current) {
        const existing = document.querySelectorAll<HTMLDivElement>(
          `[${MARKER}]`,
        );
        existing.forEach((el) => el.remove());

        const container = document.createElement("div");
        container.setAttribute(MARKER, "true");
        container.style.position = "absolute";
        container.style.left = "0";
        container.style.width = "100%";
        container.style.zIndex = "1";
        document.body.appendChild(container);
        containerRef.current = container;
        setHost(container);
      }
      reposition();
    }

    run();
    const observer = new MutationObserver(run);
    observer.observe(document.body, { childList: true, subtree: true });
    window.addEventListener("resize", reposition);

    const interval = window.setInterval(reposition, 500);

    return () => {
      observer.disconnect();
      window.removeEventListener("resize", reposition);
      window.clearInterval(interval);
    };
  }, []);

  if (!host) return null;

  // Real students, not invented ones — first distinct project owner per
  // slot, in whatever order getPublishedProjects() returned them. Cards
  // link to real profiles, so there's nothing here that isn't backed by an
  // actual account.
  const seenStudentIds = new Set<string>();
  const featuredStudents = [];
  for (const p of projects) {
    if (seenStudentIds.has(p.studentId)) continue;
    seenStudentIds.add(p.studentId);
    featuredStudents.push({
      studentId: p.studentId,
      name: p.studentName,
      field: p.field,
      // A "meet the person" card, not a second look at their project (that's
      // the section above) — their own project's problem statement doesn't
      // belong here even truncated, so fall back to what we already know
      // about them as a student.
      bio: p.university ? `Student at ${p.university}` : "Building on Provah",
      avatarUrl: p.studentAvatar || getAvatarUrl(p.studentId, 144),
    });
    if (featuredStudents.length === 4) break;
  }

  return createPortal(
    <>
      <section
        style={{
          padding: "80px 32px",
          textAlign: "center",
          background: "#fff",
        }}
      >
        <span
          style={{
            fontFamily: "'Space Mono', monospace",
            fontSize: 12,
            fontWeight: 700,
            textTransform: "uppercase",
            letterSpacing: "0.05em",
            color: "#6C4CE0",
          }}
        >
          Real projects, right now
        </span>
        <h2
          style={{
            marginTop: 12,
            fontFamily: "'Unbounded', sans-serif",
            fontWeight: 700,
            fontSize: "clamp(28px, 4vw, 36px)",
            color: "#161216",
          }}
        >
          What students are building
        </h2>

        {projects.length > 0 ? (
          <div
            style={{
              marginTop: 40,
              maxWidth: 1100,
              marginInline: "auto",
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))",
              gap: 20,
              textAlign: "left",
            }}
          >
            {projects.slice(0, 3).map((p) => (
              <PublicProjectCard key={p.id} project={p} />
            ))}
          </div>
        ) : (
          <div
            style={{
              marginTop: 32,
              maxWidth: 420,
              marginInline: "auto",
              padding: "32px 24px",
              borderRadius: 20,
              border: "2px dashed rgba(22,18,22,0.25)",
            }}
          >
            <p
              style={{
                fontFamily: "'Unbounded', sans-serif",
                fontSize: 16,
                fontWeight: 700,
                color: "#161216",
                margin: 0,
              }}
            >
              No projects yet
            </p>
            <p
              style={{
                marginTop: 8,
                fontFamily: "'Space Grotesk', sans-serif",
                fontSize: 14,
                color: "rgba(22,18,22,0.55)",
              }}
            >
              Be the first student to submit yours.
            </p>
          </div>
        )}

        <Link
          href="/showcase"
          style={{
            display: "inline-flex",
            marginTop: 32,
            alignItems: "center",
            gap: 8,
            padding: "14px 24px",
            borderRadius: 999,
            border: "3px solid #161216",
            background: "#fff",
            color: "#161216",
            boxShadow: "6px 6px 0 #161216",
            textDecoration: "none",
            fontFamily: "'Space Mono', monospace",
            fontWeight: 700,
            fontSize: 13,
            textTransform: "uppercase",
            letterSpacing: "0.03em",
          }}
        >
          Browse all projects &rarr;
        </Link>
      </section>

      <section
        style={{
          background: "#161216",
          padding: "72px 32px",
          textAlign: "center",
          borderBottom: "1px solid rgba(255,255,255,0.12)",
        }}
      >
        <h2
          style={{
            fontFamily: "'Unbounded', sans-serif",
            fontWeight: 700,
            fontSize: "clamp(28px, 4vw, 36px)",
            color: "#fff",
            margin: 0,
          }}
        >
          Meet a{" "}
          <span style={{ position: "relative", display: "inline-block" }}>
            few
            <svg
              aria-hidden="true"
              viewBox="0 0 70 14"
              style={{
                position: "absolute",
                left: -2,
                right: -2,
                bottom: -8,
                width: "calc(100% + 4px)",
                height: 12,
              }}
            >
              <path
                d="M2 9c20-7 48-7 66 1"
                stroke="#8B6CF0"
                strokeWidth="4"
                strokeLinecap="round"
                fill="none"
              />
            </svg>
          </span>{" "}
          of our student innovators
        </h2>
        <p
          style={{
            marginTop: 12,
            fontFamily: "'Space Grotesk', sans-serif",
            fontSize: 15,
            color: "rgba(255,255,255,0.6)",
          }}
        >
          Real final-year students, now building things people can actually
          find.
        </p>
        {featuredStudents.length === 0 ? (
          <div
            style={{
              marginTop: 32,
              maxWidth: 420,
              marginInline: "auto",
              padding: "32px 24px",
              borderRadius: 20,
              border: "2px dashed rgba(255,255,255,0.25)",
            }}
          >
            <p
              style={{
                fontFamily: "'Unbounded', sans-serif",
                fontSize: 16,
                fontWeight: 700,
                color: "#fff",
                margin: 0,
              }}
            >
              No student profiles yet
            </p>
            <p
              style={{
                marginTop: 8,
                fontFamily: "'Space Grotesk', sans-serif",
                fontSize: 14,
                color: "rgba(255,255,255,0.55)",
              }}
            >
              Publish the first project to be featured here.
            </p>
          </div>
        ) : (
          <div
            style={{
              marginTop: 40,
              maxWidth: 1100,
              marginInline: "auto",
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
              gap: 28,
              textAlign: "left",
            }}
          >
            {featuredStudents.map((s, i) => (
              <Link
                key={s.studentId}
                href={`/profile/${s.studentId}`}
                style={{
                  display: "block",
                  background: "#fff",
                  borderRadius: 20,
                  border: "3px solid #161216",
                  boxShadow: "6px 6px 0 #161216",
                  padding: "28px 20px",
                  textAlign: "center",
                  textDecoration: "none",
                  transform: `rotate(${i % 2 === 0 ? -2 : 2}deg)`,
                }}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={s.avatarUrl}
                  alt=""
                  width={72}
                  height={72}
                  style={{
                    width: 72,
                    height: 72,
                    borderRadius: "50%",
                    objectFit: "cover",
                    margin: "0 auto",
                    display: "block",
                    border: "3px solid #161216",
                  }}
                />
                <span
                  style={{
                    display: "inline-block",
                    marginTop: 16,
                    padding: "6px 14px",
                    borderRadius: 999,
                    background: CARD_TAG_COLORS[i % CARD_TAG_COLORS.length],
                    color: "#161216",
                    fontFamily: "'Space Mono', monospace",
                    fontSize: 11,
                    fontWeight: 700,
                    textTransform: "uppercase",
                    letterSpacing: "0.03em",
                  }}
                >
                  {s.field}
                </span>
                <p
                  style={{
                    marginTop: 14,
                    fontFamily: "'Unbounded', sans-serif",
                    fontSize: 17,
                    fontWeight: 700,
                    color: "#161216",
                  }}
                >
                  {s.name}
                </p>
                <p
                  style={{
                    marginTop: 6,
                    fontFamily: "'Space Grotesk', sans-serif",
                    fontSize: 14,
                    lineHeight: 1.5,
                    color: "rgba(22,18,22,0.6)",
                  }}
                >
                  {s.bio}
                </p>
              </Link>
            ))}
          </div>
        )}
      </section>
    </>,
    host,
  );
}

const CARD_TAG_COLORS = ["#FFC599", "#D4C5FA", "#A8E6C1", "#F6B8DD"];

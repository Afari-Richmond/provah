import Link from "next/link";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Features | Provah",
  description:
    "Everything Provah gives students, industry professionals, and mentors, free: project submissions, discovery, direct messaging, verification, and more.",
};

type Feature = {
  title: string;
  blurb: string;
  color: string;
};

const CORE_FEATURES: Feature[] = [
  {
    title: "Submit a project in minutes",
    blurb: "Title, write-up, tech stack, team, media, and links. No cost, no gatekeeping.",
    color: "#6C4CE0",
  },
  {
    title: "Reviewed before it's listed",
    blurb: "Every submission is checked for authenticity before it goes live, so it's never an open spam feed.",
    color: "#FF7A30",
  },
  {
    title: "Browse by field, university, or tech",
    blurb: "Filter real capstone projects across engineering, health, fintech, and more.",
    color: "#6C4CE0",
  },
  {
    title: "Direct messaging",
    blurb: "Professionals and mentors reach out straight to the student behind a project. No recruiter, no middleman.",
    color: "#FF7A30",
  },
  {
    title: "Verified professional accounts",
    blurb: "Every industry professional and mentor is verified before they can message a student.",
    color: "#6C4CE0",
  },
  {
    title: "Online status & last seen",
    blurb: "See who's active right now in a conversation, or when they were last around.",
    color: "#FF7A30",
  },
  {
    title: "Connections & endorsements",
    blurb: "Send connection requests and endorse the skills you've actually seen someone use.",
    color: "#6C4CE0",
  },
  {
    title: "Notifications that matter",
    blurb: "New messages, connection requests, and project updates land in one place, in real time.",
    color: "#FF7A30",
  },
  {
    title: "You control what's visible",
    blurb: "Choose what parts of your project are public, and block or report anyone misusing the platform.",
    color: "#6C4CE0",
  },
];

const ROLE_FEATURES: { role: string; color: string; items: string[] }[] = [
  {
    role: "Students",
    color: "#6C4CE0",
    items: [
      "Unlimited project submissions",
      "Full write-up, media & links per project",
      "Direct messages from professionals",
      "Always free, no catch",
    ],
  },
  {
    role: "Industry professionals",
    color: "#FF7A30",
    items: [
      "Browse real, reviewed projects by field",
      "Reach out to students directly",
      "Verified listings only, no recruiter fees",
      "Always free, no catch",
    ],
  },
  {
    role: "Mentors & investors",
    color: "#6C4CE0",
    items: [
      "Spot a project worth backing",
      "Direct messaging, no finder's fees",
      "Unlimited outreach",
      "Always free, no catch",
    ],
  },
];

const UPCOMING_FEATURES: { title: string; blurb: string }[] = [
  {
    title: "Mobile app",
    blurb: "The same discovery and messaging experience, built for iOS and Android. Join the waitlist on any marketing page to get notified.",
  },
  {
    title: "Video project walkthroughs",
    blurb: "A short video alongside the write-up, for projects that are easier to show than describe.",
  },
  {
    title: "University leaderboards",
    blurb: "See which schools and departments are producing the most discovered projects each term.",
  },
  {
    title: "Richer search",
    blurb: "Filter by specific technologies, keywords inside write-ups, and project status at a glance.",
  },
];

function SectionHeading({
  eyebrow,
  title,
  subtitle,
  dark,
}: {
  eyebrow: string;
  title: string;
  subtitle?: string;
  dark?: boolean;
}) {
  return (
    <div style={{ textAlign: "center", maxWidth: 640, margin: "0 auto 48px" }}>
      <span
        style={{
          display: "inline-flex",
          alignItems: "center",
          gap: 8,
          fontFamily: "'Space Mono', monospace",
          fontSize: 12,
          fontWeight: 700,
          textTransform: "uppercase",
          letterSpacing: "0.05em",
          color: dark ? "#9B80EC" : "#6C4CE0",
        }}
      >
        <span style={{ width: 8, height: 8, borderRadius: 2, background: dark ? "#9B80EC" : "#6C4CE0" }} />
        {eyebrow}
      </span>
      <h2
        style={{
          marginTop: 12,
          fontFamily: "'Unbounded', sans-serif",
          fontWeight: 700,
          fontSize: "clamp(28px, 4vw, 40px)",
          lineHeight: 1.2,
          color: dark ? "#fff" : "#161216",
        }}
      >
        {title}
      </h2>
      {subtitle && (
        <p
          style={{
            marginTop: 12,
            fontFamily: "'Space Grotesk', sans-serif",
            fontSize: 16,
            lineHeight: 1.6,
            color: dark ? "rgba(255,255,255,0.7)" : "rgba(22,18,22,0.6)",
          }}
        >
          {subtitle}
        </p>
      )}
    </div>
  );
}

export default function FeaturesPage() {
  return (
    <div style={{ background: "#fff", minHeight: "100vh" }}>
      {/* Hero */}
      <div style={{ padding: "72px 32px 56px", textAlign: "center" }}>
        <span
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: 8,
            fontFamily: "'Space Mono', monospace",
            fontSize: 12,
            fontWeight: 700,
            textTransform: "uppercase",
            letterSpacing: "0.05em",
            color: "#6C4CE0",
          }}
        >
          <span style={{ width: 8, height: 8, borderRadius: 2, background: "#6C4CE0" }} />
          What&apos;s inside
        </span>
        <h1
          style={{
            marginTop: 16,
            fontFamily: "'Unbounded', sans-serif",
            fontWeight: 700,
            fontSize: "clamp(32px, 5vw, 48px)",
            lineHeight: 1.15,
            color: "#161216",
            maxWidth: 720,
            marginInline: "auto",
          }}
        >
          Everything Provah gives you, free.
        </h1>
        <p
          style={{
            margin: "16px auto 0",
            maxWidth: 560,
            fontFamily: "'Space Grotesk', sans-serif",
            fontSize: 16,
            lineHeight: 1.6,
            color: "rgba(22,18,22,0.6)",
          }}
        >
          From submitting a capstone project to messaging the professional who
          found it: here&apos;s every feature, for every role, with nothing
          held back behind a paywall.
        </p>
        <div
          style={{
            marginTop: 28,
            display: "flex",
            justifyContent: "center",
            flexWrap: "wrap",
            gap: 16,
          }}
        >
          <Link
            href="/signup"
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 8,
              padding: "14px 28px",
              borderRadius: 999,
              border: "3px solid #161616",
              background: "#FFA800",
              color: "#161616",
              boxShadow: "6px 6px 0 #161616",
              textDecoration: "none",
              fontFamily: "'Space Mono', monospace",
              fontWeight: 700,
              fontSize: 14,
              textTransform: "uppercase",
              letterSpacing: "0.03em",
            }}
          >
            Sign up free
          </Link>
          <Link
            href="/showcase"
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 8,
              padding: "14px 28px",
              borderRadius: 999,
              border: "3px solid #161616",
              background: "#fff",
              color: "#161616",
              textDecoration: "none",
              fontFamily: "'Space Mono', monospace",
              fontWeight: 700,
              fontSize: 14,
              textTransform: "uppercase",
              letterSpacing: "0.03em",
            }}
          >
            Browse projects →
          </Link>
        </div>
      </div>

      {/* Core features */}
      <div style={{ padding: "0 32px 96px" }}>
        <SectionHeading
          eyebrow="Core platform"
          title="Built for real work, not a portfolio feed"
        />
        <div
          style={{
            maxWidth: 1100,
            margin: "0 auto",
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))",
            gap: 24,
          }}
        >
          {CORE_FEATURES.map((feature) => (
            <div
              key={feature.title}
              style={{
                display: "flex",
                flexDirection: "column",
                gap: 12,
                padding: 28,
                borderRadius: 20,
                border: "2px solid #161216",
                boxShadow: "6px 6px 0 #161216",
                background: "#fff",
              }}
            >
              <span
                style={{
                  width: 14,
                  height: 14,
                  borderRadius: 4,
                  background: feature.color,
                }}
              />
              <h3
                style={{
                  fontFamily: "'Unbounded', sans-serif",
                  fontSize: 18,
                  fontWeight: 700,
                  color: "#161216",
                  margin: 0,
                }}
              >
                {feature.title}
              </h3>
              <p
                style={{
                  fontFamily: "'Space Grotesk', sans-serif",
                  fontSize: 14,
                  lineHeight: 1.6,
                  color: "rgba(22,18,22,0.6)",
                  margin: 0,
                }}
              >
                {feature.blurb}
              </p>
            </div>
          ))}
        </div>
      </div>

      {/* Role-specific features */}
      <div style={{ background: "#161216", padding: "80px 32px" }}>
        <SectionHeading
          eyebrow="By role"
          title="Free for everyone, always"
          subtitle="No subscriptions, no commissions, no hidden fees for students or professionals."
          dark
        />
        <div
          style={{
            maxWidth: 1100,
            margin: "0 auto",
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))",
            gap: 24,
          }}
        >
          {ROLE_FEATURES.map((role) => (
            <div
              key={role.role}
              style={{
                display: "flex",
                flexDirection: "column",
                gap: 16,
                padding: 28,
                borderRadius: 20,
                border: "2px solid #161216",
                boxShadow: "6px 6px 0 #161216",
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
                  color: role.color,
                }}
              >
                {role.role}
              </span>
              <ul
                style={{
                  margin: 0,
                  padding: 0,
                  listStyle: "none",
                  display: "flex",
                  flexDirection: "column",
                  gap: 10,
                }}
              >
                {role.items.map((item) => (
                  <li
                    key={item}
                    style={{
                      display: "flex",
                      alignItems: "flex-start",
                      gap: 8,
                      fontFamily: "'Space Grotesk', sans-serif",
                      fontSize: 14,
                      lineHeight: 1.5,
                      color: "#161216",
                    }}
                  >
                    <span style={{ color: role.color, fontWeight: 700 }}>✓</span>
                    {item}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>

      {/* Upcoming / roadmap */}
      <div style={{ padding: "96px 32px" }}>
        <SectionHeading
          eyebrow="Coming soon"
          title="What we're building next"
          subtitle="Provah is early and still shipping — here's what's on the roadmap."
        />
        <div
          style={{
            maxWidth: 900,
            margin: "0 auto",
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))",
            gap: 24,
          }}
        >
          {UPCOMING_FEATURES.map((feature) => (
            <div
              key={feature.title}
              style={{
                display: "flex",
                flexDirection: "column",
                gap: 10,
                padding: 24,
                borderRadius: 20,
                border: "2px dashed rgba(22,18,22,0.25)",
              }}
            >
              <span
                style={{
                  fontFamily: "'Space Mono', monospace",
                  fontSize: 11,
                  fontWeight: 700,
                  textTransform: "uppercase",
                  letterSpacing: "0.05em",
                  color: "#FF7A30",
                }}
              >
                Planned
              </span>
              <h3
                style={{
                  fontFamily: "'Unbounded', sans-serif",
                  fontSize: 17,
                  fontWeight: 700,
                  color: "#161216",
                  margin: 0,
                }}
              >
                {feature.title}
              </h3>
              <p
                style={{
                  fontFamily: "'Space Grotesk', sans-serif",
                  fontSize: 14,
                  lineHeight: 1.6,
                  color: "rgba(22,18,22,0.6)",
                  margin: 0,
                }}
              >
                {feature.blurb}
              </p>
            </div>
          ))}
        </div>
      </div>

      {/* Final CTA — same band every other marketing page shows right
          before its footer, since this page is hand-rolled (not a Framer
          fragment) and never got either of those automatically. Marked with
          PreFooterCta's own marker attribute so that globally-mounted
          component (which inserts this exact band before any Framer
          footer it finds) doesn't also insert a second one ahead of ours. */}
      <div
        data-provah-pre-footer-cta="true"
        style={{ background: "#fff", padding: "96px 32px", textAlign: "center", borderTop: "1px solid #E5E5E5" }}
      >
        <span
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: 10,
            fontFamily: "'Space Mono', monospace",
            fontSize: 13,
            fontWeight: 700,
            letterSpacing: "0.05em",
            textTransform: "uppercase",
            color: "#161616",
          }}
        >
          <span style={{ width: 12, height: 12, background: "#FF7A30", flexShrink: 0 }} />
          Submit now
        </span>
        <h2
          style={{
            margin: "16px auto 0",
            maxWidth: 640,
            fontFamily: "'Unbounded', sans-serif",
            fontWeight: 700,
            fontSize: "clamp(28px, 4vw, 40px)",
            lineHeight: 1.25,
            color: "#161216",
          }}
        >
          Your final year project shouldn&apos;t{" "}
          <span style={{ position: "relative", display: "inline-block" }}>
            end with a grade.
            <svg
              aria-hidden="true"
              viewBox="0 0 220 20"
              style={{ position: "absolute", left: -4, right: -4, bottom: -6, width: "calc(100% + 8px)", height: 16 }}
            >
              <path d="M4 12c40-8 160-8 212 2" stroke="#FF7A30" strokeWidth={7} strokeLinecap="round" fill="none" />
            </svg>
          </span>
        </h2>
        <p
          style={{
            margin: "24px auto 0",
            maxWidth: 520,
            fontFamily: "'Space Grotesk', sans-serif",
            fontSize: 16,
            lineHeight: 1.6,
            color: "rgba(22,18,22,0.6)",
          }}
        >
          It takes minutes to submit, and every project is reviewed within days. No fees, no gatekeeping,
          ever.
        </p>
        <Link
          href="/signup"
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: 8,
            marginTop: 32,
            padding: "16px 32px",
            borderRadius: 999,
            border: "3px solid #161616",
            background: "#FFA800",
            color: "#161216",
            boxShadow: "6px 6px 0 #161616",
            textDecoration: "none",
            fontFamily: "'Space Mono', monospace",
            fontWeight: 700,
            fontSize: 14,
            textTransform: "uppercase",
            letterSpacing: "0.03em",
          }}
        >
          Submit your project
        </Link>
      </div>

      {/* Footer — matches the one every Framer-exported marketing page
          already has (via FooterFixes), since this page doesn't come from
          a Framer fragment and so never gets it patched in automatically. */}
      <footer style={{ background: "#161221", padding: "48px 32px", textAlign: "center" }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/images/provah-logo-white.png" alt="Provah" width={148} style={{ margin: "0 auto", height: "auto" }} />
        <nav
          style={{
            marginTop: 28,
            display: "flex",
            flexWrap: "wrap",
            justifyContent: "center",
            gap: 28,
            fontFamily: "'Space Mono', monospace",
            fontSize: 13,
            fontWeight: 700,
            textTransform: "uppercase",
            letterSpacing: "0.03em",
          }}
        >
          <Link href="/" style={{ color: "#fff", textDecoration: "none" }}>
            Home
          </Link>
          <Link href="/categories" style={{ color: "#fff", textDecoration: "none" }}>
            Categories
          </Link>
          <Link href="/showcase" style={{ color: "#fff", textDecoration: "none" }}>
            Showcase
          </Link>
          <Link href="/how-it-works" style={{ color: "#fff", textDecoration: "none" }}>
            How it works
          </Link>
          <Link href="/about" style={{ color: "#fff", textDecoration: "none" }}>
            About
          </Link>
        </nav>
        <p
          // FooterFixes (mounted globally for the Framer-exported marketing
          // pages) matches any paragraph containing "Built by students" and
          // rebuilds it, assuming it's an unprocessed Framer footer — this
          // marker is the same one it uses to recognize "already done" and
          // skip, so it doesn't double up this hand-rolled one.
          data-provah-footer-line="true"
          style={{
            marginTop: 28,
            fontFamily: "'Space Grotesk', sans-serif",
            fontSize: 13,
            color: "rgba(255,255,255,0.6)",
          }}
        >
          <Link href="/privacy" style={{ color: "#FF7A30", textDecoration: "underline" }}>
            Privacy
          </Link>{" "}
          · <Link href="/terms" style={{ color: "#FF7A30", textDecoration: "underline" }}>Terms</Link> · ©{" "}
          {new Date().getFullYear()} Provah. Built by students, for the world to see. · Designed by{" "}
          <a
            href="https://www.designbalcony.com"
            target="_blank"
            rel="noopener noreferrer"
            style={{ color: "#FF7A30", textDecoration: "underline" }}
          >
            Design Balcony
          </a>
        </p>
      </footer>
    </div>
  );
}

import Link from "next/link";
import { NotFoundFace } from "@/components/NotFoundFace";

// This is the one Next.js actually renders for a URL that matches no route
// at all (a typo'd link, an old bookmark) — the (app) and (marketing) route
// groups each have their own not-found.tsx too, but those only fire for a
// notFound() thrown from a page already inside that group's layout; an
// unmatched top-level path doesn't belong to either group at the routing
// level, so without this one Next fell back to its bare, unbranded default
// 404 instead. Styled with inline styles rather than Tailwind classes
// since this renders under the bare root layout, which doesn't load
// globals.css (only the (app) layout does) — the same constraint the
// marketing pages work around.
const BODY: React.CSSProperties = {
  fontFamily: "'Space Grotesk', sans-serif",
  fontSize: 15,
  lineHeight: 1.6,
  color: "rgba(22,22,22,0.65)",
};

const CTA_STYLE: React.CSSProperties = {
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  gap: 8,
  fontFamily: "'Space Mono', monospace",
  fontWeight: 700,
  lineHeight: 1,
  textTransform: "uppercase",
  fontSize: 14,
  letterSpacing: "0.03em",
  padding: "15px 28px",
  borderRadius: 999,
  border: "3px solid #161616",
  background: "#FFA800",
  color: "#161616",
  boxShadow: "6px 6px 0 #161616",
  textDecoration: "none",
};

export default function NotFound() {
  return (
    <div
      style={{
        display: "flex",
        minHeight: "100vh",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        textAlign: "center",
        gap: 16,
        maxWidth: 480,
        margin: "0 auto",
        padding: "96px 24px",
      }}
    >
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          gap: "0.02em",
          fontFamily: "'Unbounded', sans-serif",
          fontWeight: 800,
          fontSize: "clamp(80px, 18vw, 170px)",
          lineHeight: 1,
          color: "#161616",
        }}
      >
        <span>4</span>
        <NotFoundFace />
        <span>4</span>
      </div>
      <h1
        style={{
          fontFamily: "'Unbounded', sans-serif",
          fontSize: 32,
          fontWeight: 700,
          color: "#161616",
          margin: 0,
        }}
      >
        This page wandered off.
      </h1>
      <p style={BODY}>Whatever you were looking for isn&apos;t here anymore, or never was.</p>
      <Link href="/" style={{ ...CTA_STYLE, marginTop: 8 }}>
        Back to Provah
      </Link>
    </div>
  );
}

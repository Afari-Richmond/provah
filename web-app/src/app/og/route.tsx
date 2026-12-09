import { ImageResponse } from "next/og";

// Every marketing page's meta.json pointed ogImage at a leftover asset from
// the Framer reference template this site was built from — a screenshot
// still branded "Beam." — so every link shared from provah.live showed a
// competitor's unrelated product in its preview card instead of Provah's
// own. Generated on request rather than a static file, so it can't drift
// out of date the way a hand-exported PNG would, and has zero external
// fetches (no logo image, no custom webfont) so it can't fail for a social
// platform's preview crawler.
export const contentType = "image/png";

const STRIPE_COLORS = ["#6C4CE0", "#FF7A30", "#161221", "#9B80EC", "#FFB380"];

export async function GET() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          background: "#ffffff",
        }}
      >
        <div style={{ display: "flex", width: "100%", height: 14 }}>
          {STRIPE_COLORS.map((c) => (
            <div key={c} style={{ display: "flex", flex: 1, background: c, height: "100%" }} />
          ))}
        </div>
        <div
          style={{
            display: "flex",
            flex: 1,
            flexDirection: "column",
            justifyContent: "center",
            padding: "0 90px",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                width: 64,
                height: 64,
                borderRadius: 999,
                background: "#FFA800",
                border: "4px solid #161216",
                fontSize: 36,
                fontWeight: 700,
                color: "#161216",
              }}
            >
              P
            </div>
            <div style={{ display: "flex", fontSize: 44, fontWeight: 700, color: "#161216" }}>Provah</div>
          </div>
          <div
            style={{
              display: "flex",
              marginTop: 36,
              fontSize: 54,
              fontWeight: 700,
              lineHeight: 1.15,
              color: "#161216",
              maxWidth: 980,
            }}
          >
            Where final-year capstone projects get discovered
          </div>
          <div
            style={{
              display: "flex",
              marginTop: 28,
              fontSize: 26,
              lineHeight: 1.5,
              color: "rgba(22,18,22,0.6)",
              maxWidth: 880,
            }}
          >
            Real, reviewed capstone projects from African final-year students — free for students and
            professionals.
          </div>
        </div>
      </div>
    ),
    { width: 1200, height: 630 },
  );
}

import { readFileSync } from "fs";
import path from "path";
import { ImageResponse } from "next/og";

// Every marketing page's meta.json pointed ogImage at a leftover asset from
// the Framer reference template this site was built from — a screenshot
// still branded "Beam." — so every link shared from provah.live showed a
// competitor's unrelated product in its preview card instead of Provah's
// own. Generated on request (can't drift out of date the way a hand-
// exported PNG would), and mirrors the actual homepage hero — same
// headline, same photo, same "Student-built"/"Free Collaboration" badges
// — rather than a plain generic card, per request.
//
// The hero photo is read straight off disk (public/images/home-hero.jpg,
// the same file HomeFixes.tsx uses for the real hero) instead of fetched
// over HTTP — no network round trip, and no dependency on a request to
// our own domain succeeding before this route can render.
export const contentType = "image/png";

const STRIPE_COLORS = ["#6C4CE0", "#FF7A30", "#161221", "#9B80EC", "#FFB380"];

export async function GET() {
  const heroImage = readFileSync(path.join(process.cwd(), "public/images/home-hero.jpg"));
  const heroImageSrc = `data:image/jpeg;base64,${heroImage.toString("base64")}`;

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

        <div style={{ display: "flex", flex: 1 }}>
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              justifyContent: "center",
              width: "52%",
              padding: "0 56px 0 64px",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  width: 44,
                  height: 44,
                  borderRadius: 999,
                  background: "#FFA800",
                  border: "3px solid #161216",
                  fontSize: 24,
                  fontWeight: 700,
                  color: "#161216",
                }}
              >
                P
              </div>
              <div style={{ display: "flex", fontSize: 28, fontWeight: 700, color: "#161216" }}>Provah</div>
            </div>

            <div
              style={{
                display: "flex",
                marginTop: 28,
                fontSize: 46,
                fontWeight: 700,
                lineHeight: 1.18,
                color: "#161216",
              }}
            >
              Your final year project could be Africa&apos;s next big solution.
            </div>

            <div
              style={{
                display: "flex",
                marginTop: 22,
                fontSize: 20,
                lineHeight: 1.5,
                color: "rgba(22,18,22,0.6)",
              }}
            >
              Real, reviewed capstone projects from African final-year students — free for students
              and professionals.
            </div>
          </div>

          <div style={{ display: "flex", width: "48%", position: "relative" }}>
            {/* next/og renders this via Satori, not the DOM — next/image and
                alt text don't apply here. */}
            {/* eslint-disable-next-line @next/next/no-img-element, jsx-a11y/alt-text */}
            <img
              src={heroImageSrc}
              width={576}
              height={630}
              style={{ width: "100%", height: "100%", objectFit: "cover" }}
            />
            <div
              style={{
                display: "flex",
                position: "absolute",
                top: 36,
                left: 28,
                alignItems: "center",
                gap: 6,
                transform: "rotate(-6deg)",
                background: "#FF7A30",
                border: "3px solid #161216",
                borderRadius: 999,
                padding: "10px 18px",
                fontSize: 16,
                fontWeight: 700,
                letterSpacing: 1,
                color: "#161216",
              }}
            >
              STUDENT-BUILT
            </div>
            <div
              style={{
                display: "flex",
                position: "absolute",
                bottom: 40,
                left: 28,
                background: "#6C4CE0",
                border: "3px solid #161216",
                borderRadius: 999,
                padding: "10px 20px",
                fontSize: 16,
                fontWeight: 700,
                letterSpacing: 1,
                color: "#ffffff",
              }}
            >
              FREE COLLABORATION
            </div>
          </div>
        </div>
      </div>
    ),
    { width: 1200, height: 630 },
  );
}

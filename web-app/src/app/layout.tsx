import type { Metadata, Viewport } from "next";
import { Suspense } from "react";
import { NavigationSpinner } from "@/components/NavigationSpinner";
import { AnalyticsTracker } from "@/components/AnalyticsTracker";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_MARKETING_SITE_URL ?? "https://provah.live"),
};

// Without an explicit maximumScale, Next's default viewport
// (width=device-width, initial-scale=1) leaves mobile Safari/Chrome free to
// auto-zoom the whole page when focusing any input smaller than 16px — and
// that zoomed state doesn't reset when the on-screen keyboard closes,
// leaving the UI shifted and cut off at the edges (seen on the message
// composer). Pinning the max scale stops the automatic zoom-on-focus jump;
// manual pinch-zoom for accessibility still works since this doesn't set
// userScalable: false.
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en">
      <body>
        {children}
        <Suspense fallback={null}>
          <NavigationSpinner />
        </Suspense>
        <AnalyticsTracker />
      </body>
    </html>
  );
}

import type { Metadata } from "next";
import { Suspense } from "react";
import { NavigationSpinner } from "@/components/NavigationSpinner";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_MARKETING_SITE_URL ?? "https://provah.live"),
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en">
      <body>
        {children}
        <Suspense fallback={null}>
          <NavigationSpinner />
        </Suspense>
      </body>
    </html>
  );
}

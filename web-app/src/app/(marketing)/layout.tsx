import { Suspense } from "react";
import { MarketingNav } from "@/components/marketing/MarketingNav";
import { WaitlistPopup } from "@/components/marketing/WaitlistPopup";
import { FooterFixes } from "@/components/marketing/FooterFixes";
import { ContrastFixes } from "@/components/marketing/ContrastFixes";
import { PreFooterCta } from "@/components/marketing/PreFooterCta";
import { FramerCrashRecovery } from "@/components/marketing/FramerCrashRecovery";

// Matches MarketingNav's own stripe + logo row (same heights) so there's no
// layout shift once the real header (which needs a profile lookup) resolves.
function MarketingNavFallback() {
  return (
    <div style={{ position: "sticky", top: 0, zIndex: 20, width: "100%", background: "#fff", borderBottom: "1px solid #ddd" }}>
      <div style={{ display: "flex", width: "100%", height: 5 }}>
        <div style={{ flex: 1, background: "#6C4CE0" }} />
        <div style={{ flex: 1, background: "#FF7A30" }} />
        <div style={{ flex: 1, background: "#161221" }} />
        <div style={{ flex: 1, background: "#9B80EC" }} />
        <div style={{ flex: 1, background: "#FFB380" }} />
      </div>
      <div style={{ maxWidth: 1200, margin: "0 auto", padding: "18px 32px" }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/images/provah-logo.png" alt="Provah" width={152} height={36} style={{ height: 36, width: "auto" }} />
      </div>
    </div>
  );
}

export default function MarketingLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <link
        rel="stylesheet"
        href="https://fonts.googleapis.com/css2?family=Unbounded:wght@600;700&family=Space+Grotesk:wght@400;500;600&family=Space+Mono:wght@400;700&display=swap"
      />
      <style>{`
        .framer-jhrwe5-container { display: none !important; }
        #__framer-badge-container { display: none !important; }
        a, button, [role="button"], summary, select, label {
          cursor: pointer;
        }
      `}</style>
      <Suspense fallback={<MarketingNavFallback />}>
        <MarketingNav />
      </Suspense>
      {children}
      <WaitlistPopup />
      <FooterFixes />
      <ContrastFixes />
      <PreFooterCta />
      <FramerCrashRecovery />
    </>
  );
}

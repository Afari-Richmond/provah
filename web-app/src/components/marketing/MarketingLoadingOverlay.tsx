/**
 * Marketing-route equivalent of FullScreenLoadingOverlay (src/components/ui/Spinner.tsx).
 * That one depends on Tailwind utilities and the .provah-spinner* classes
 * from globals.css, which marketing pages never load — so when Next shows
 * it as this route group's loading.tsx fallback, it renders with no
 * applicable styles at all: no fixed positioning, no background, no sizing.
 * The user sees that as a blank page, not a loading state. This is the same
 * inline-styles-only approach NavigationSpinner already uses for the same
 * reason, kept as a plain (non-client) component since this needs to render
 * during the server-side delay itself, before any JS has hydrated.
 */
export function MarketingLoadingOverlay() {
  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 999,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: "rgba(255, 255, 255, 0.55)",
        backdropFilter: "blur(1px)",
      }}
    >
      <style>{`
        @keyframes provah-marketing-spin { to { transform: rotate(360deg); } }
        @keyframes provah-marketing-pulse { 0%, 100% { transform: scale(1); } 50% { transform: scale(1.08); } }
      `}</style>
      <div style={{ position: "relative", width: 72, height: 72 }}>
        <div
          style={{
            position: "absolute",
            inset: 0,
            borderRadius: 9999,
            background:
              "conic-gradient(#6C4CE0 0% 20%, #FF7A30 20% 40%, #161221 40% 60%, #9B80EC 60% 80%, #FFB380 80% 100%)",
            WebkitMask:
              "radial-gradient(farthest-side, transparent calc(100% - 5px), #000 calc(100% - 5px))",
            mask: "radial-gradient(farthest-side, transparent calc(100% - 5px), #000 calc(100% - 5px))",
            animation: "provah-marketing-spin 1.6s linear infinite",
          }}
        />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/icon.png"
          alt=""
          width={32}
          height={32}
          style={{
            position: "absolute",
            inset: 0,
            margin: "auto",
            animation: "provah-marketing-pulse 2.1s ease-in-out infinite",
          }}
        />
      </div>
    </div>
  );
}

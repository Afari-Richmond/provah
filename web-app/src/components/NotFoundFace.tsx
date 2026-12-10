// Stand-in for the "0" in "404" — a solid glyph sized to match the digits
// around it (height set in em, so it scales with the heading's font-size)
// rather than a fixed-pixel icon that would drift out of proportion.
export function NotFoundFace() {
  return (
    <svg
      viewBox="0 0 100 100"
      style={{ height: "0.78em", width: "0.78em", display: "inline-block", verticalAlign: "-0.03em" }}
      aria-hidden="true"
    >
      <circle cx="50" cy="50" r="48" fill="#161616" />
      <ellipse cx="33" cy="42" rx="6" ry="8" fill="#fff" transform="rotate(-8 33 42)" />
      <ellipse cx="67" cy="42" rx="6" ry="8" fill="#fff" transform="rotate(8 67 42)" />
      <path d="M28 72 Q50 58 72 72" stroke="#fff" strokeWidth="7" strokeLinecap="round" fill="none" />
      <path d="M31 54 q3 9 -1 15" stroke="#FFA800" strokeWidth="5" strokeLinecap="round" fill="none" />
    </svg>
  );
}

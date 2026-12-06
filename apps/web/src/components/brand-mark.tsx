/** The Talewood mark: a small tree holding a light in its branches. */
export function BrandMark({ className = "", tone = "dark" }: { className?: string; tone?: "dark" | "light" }) {
  const stroke = tone === "dark" ? "#1c1b18" : "#f6f3ec";
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
      <circle cx="16" cy="12" r="9.5" fill="#f2c46d" opacity="0.22" className="tw-flicker" style={{ transformOrigin: "16px 12px" }} />
      <path
        d="M16 29V17m0 0c-1.6-2.4-4.4-3.4-7-2.6M16 17c1.6-2.6 4.6-3.6 7.2-2.6M16 21c-1.4-1-3-1.3-4.6-.9"
        stroke={stroke}
        strokeWidth="1.7"
        strokeLinecap="round"
        fill="none"
      />
      <path d="M8.5 13.5C7 8.5 11 4 16 4s9 4.5 7.5 9.5" stroke={stroke} strokeWidth="1.7" strokeLinecap="round" fill="none" />
      <circle cx="16" cy="11" r="2.6" fill="#e0a84e" />
      <path d="M11 29h10" stroke={stroke} strokeWidth="1.7" strokeLinecap="round" />
    </svg>
  );
}

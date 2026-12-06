/** The brand mark: a small paper lantern. */
export function LanternMark({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
      <path d="M16 3v3" stroke="#1c1b18" strokeWidth="1.6" strokeLinecap="round" />
      <rect x="11" y="6" width="10" height="3" rx="1.5" fill="#1c1b18" />
      <path d="M9.5 12c0-1.7 1.3-3 3-3h7c1.7 0 3 1.3 3 3v9c0 1.7-1.3 3-3 3h-7c-1.7 0-3-1.3-3-3z" fill="#f3e7cf" stroke="#1c1b18" strokeWidth="1.6" />
      <circle cx="16" cy="16.5" r="3.2" fill="#b9842f" className="lf-glow" />
      <rect x="11" y="24" width="10" height="3" rx="1.5" fill="#1c1b18" />
    </svg>
  );
}

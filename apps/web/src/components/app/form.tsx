/* Shared inputs for the memorial app: calm, large touch targets, visible focus. */
export const inputCls =
  "w-full rounded-xl border border-line bg-surface px-4 py-3 body-3 text-ink placeholder:text-muted/70 transition-colors duration-300 focus:border-sage focus:outline-none focus:ring-2 focus:ring-sage/20";

export const primaryBtn =
  "inline-flex items-center justify-center gap-2 rounded-full bg-ink px-6 py-3 button-md text-cream transition-all duration-300 ease-[var(--ease-soft)] hover:-translate-y-px hover:bg-ink-deep active:scale-[0.98] disabled:pointer-events-none disabled:opacity-50";

export const quietBtn =
  "inline-flex items-center justify-center gap-2 rounded-full border border-line bg-surface px-5 py-3 button-md text-ink transition-colors duration-300 hover:bg-sage-soft active:scale-[0.98] disabled:pointer-events-none disabled:opacity-50";

export function Label({ htmlFor, children, hint }: { htmlFor: string; children: React.ReactNode; hint?: string }) {
  return (
    <label htmlFor={htmlFor} className="block">
      <span className="title-3 text-ink">{children}</span>
      {hint ? <span className="mt-1 block caption-2 text-muted">{hint}</span> : null}
    </label>
  );
}

export function AppShell({ children, narrow = false }: { children: React.ReactNode; narrow?: boolean }) {
  return <div className={`mx-auto w-full px-6 pb-24 pt-28 md:pt-32 ${narrow ? "max-w-xl" : "max-w-4xl"}`}>{children}</div>;
}

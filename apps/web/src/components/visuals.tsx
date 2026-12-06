/* Illustrated previews of the three keepsakes. Original artwork, drawn in code. */

const flowers: [number, number, string, number][] = [
  [92, 318, "#e8a0a8", 1], [128, 336, "#f2c66d", 1], [168, 322, "#c9a7e0", 0.8], [206, 342, "#e8a0a8", 1],
  [246, 328, "#ffffff", 0.9], [300, 346, "#f2c66d", 1], [338, 330, "#e8a0a8", 0.7], [376, 348, "#c9a7e0", 1],
  [414, 334, "#f2c66d", 0.9], [452, 350, "#ffffff", 1], [150, 360, "#f2c66d", 0.9], [268, 366, "#c9a7e0", 1],
  [356, 370, "#e8a0a8", 0.9], [430, 372, "#f2c66d", 0.8], [112, 376, "#c9a7e0", 0.9], [486, 330, "#e8a0a8", 0.8],
];

export function GardenScene({ petName = "Biscuit", years = "2011 to 2024", night = false }: { petName?: string; years?: string; night?: boolean }) {
  const c = night
    ? { sky: "#151a2c", sun: "#f6efdf", h1: "#232a40", h2: "#1c2236", h3: "#171c2d", path: "#2c3149", tree: "#10151f", trunk: "#0c1018", bench: "#0f131c", stone: "#e9e2d2", stoneLine: "#cfc3a8", lantern: "#f2c46d", glow: "#f2c46d" }
    : { sky: "#efe8da", sun: "#f6dfae", h1: "#c9d4c3", h2: "#a9bba5", h3: "#8ea48b", path: "#e3d6bd", tree: "#4f6b57", trunk: "#6b5641", bench: "#7a5f45", stone: "#f7f3ea", stoneLine: "#d9cfbd", lantern: "#b9842f", glow: "#f6dfae" };
  return (
    <figure className="relative overflow-hidden rounded-3xl">
      <svg viewBox="0 0 560 420" role="img" aria-label={`A memorial garden for ${petName}, with flowers, lanterns and a bench`} className="h-auto w-full">
        <rect width="560" height="420" rx="24" fill={c.sky} />
        {night ? [[40, 40], [120, 70], [200, 30], [290, 60], [360, 24], [500, 50], [520, 120], [80, 130], [250, 110]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r="1.4" fill="#fffaf0" className="tw-twinkle" style={{ animationDelay: `${i * 0.5}s` }} />) : null}
        {/* soft evening sun */}
        <circle cx="430" cy="110" r="46" fill={c.sun} opacity={night ? 0.95 : 1} />
        {/* hills */}
        <path d="M0 250 C120 200 220 214 300 236 C380 258 470 214 560 230 V420 H0Z" fill={c.h1} />
        <path d="M0 290 C110 262 210 270 300 286 C400 304 480 276 560 286 V420 H0Z" fill={c.h2} />
        <path d="M0 312 C140 300 260 306 360 314 C450 322 510 312 560 316 V420 H0Z" fill={c.h3} />
        {/* path */}
        <path d="M262 420 C270 380 300 350 330 318 L346 318 C330 350 318 384 318 420Z" fill={c.path} />
        {/* evergreen tree */}
        <g transform="translate(64 168)">
          <rect x="30" y="120" width="10" height="34" rx="3" fill={c.trunk} />
          <path d="M35 0 L70 70 H52 L78 120 H-8 L18 70 H0Z" fill={c.tree} />
        </g>
        {/* bench */}
        <g transform="translate(400 262)">
          <rect x="0" y="0" width="84" height="8" rx="3" fill={c.bench} />
          <rect x="0" y="14" width="84" height="8" rx="3" fill={c.bench} />
          <rect x="6" y="22" width="6" height="22" rx="2" fill={c.bench} />
          <rect x="72" y="22" width="6" height="22" rx="2" fill={c.bench} />
        </g>
        {/* name stone */}
        <g transform="translate(226 262)">
          <path d="M0 40 V16 C0 7 7 0 16 0 H76 C85 0 92 7 92 16 V40Z" fill={c.stone} stroke={c.stoneLine} />
          <text x="46" y="21" textAnchor="middle" fontSize="12" fontWeight="600" fill="#1c1b18" fontFamily="Manrope Variable, sans-serif">{petName}</text>
          <text x="46" y="34" textAnchor="middle" fontSize="8" fill="#66625a" fontFamily="Manrope Variable, sans-serif">{years}</text>
        </g>
        {/* flowers */}
        {flowers.map(([x, y, c, s], i) => (
          <g key={i} transform={`translate(${x} ${y}) scale(${s})`}>
            <g className="lf-sway" style={{ animationDelay: `${(i % 5) * 0.7}s` }}>
              <path d="M0 0 V22" stroke="#4f6b57" strokeWidth="2" />
              <circle cx="-4" cy="-2" r="4.5" fill={c} />
              <circle cx="4" cy="-2" r="4.5" fill={c} />
              <circle cx="0" cy="-7" r="4.5" fill={c} />
              <circle cx="0" cy="3" r="4.5" fill={c} />
              <circle cx="0" cy="-2" r="2.6" fill="#b9842f" />
            </g>
          </g>
        ))}
        {/* floating lanterns */}
        {[[150, 120], [228, 84], [318, 132], [500, 170]].map(([x, y], i) => (
          <g key={i} transform={`translate(${x} ${y})`}>
            <circle r={night ? 22 : 16} fill={c.glow} opacity={night ? 0.35 : 1} className="lf-glow" style={{ animationDelay: `${i * 0.9}s` }} />
            <rect x="-7" y="-9" width="14" height="18" rx="5" fill="#f3e7cf" stroke={c.lantern} strokeWidth="1.4" />
            <circle r="3" fill={c.lantern} />
          </g>
        ))}
      </svg>
      <figcaption className="pointer-events-none absolute bottom-4 left-4 right-4 flex flex-wrap gap-2">
        <span className="rounded-full border border-line bg-surface/90 px-3 py-1 caption-4 text-ink backdrop-blur">Maya planted a sunflower</span>
        <span className="hidden rounded-full border border-line bg-surface/90 px-3 py-1 caption-4 text-ink backdrop-blur sm:inline">Uncle Ray left a porchlight on</span>
      </figcaption>
    </figure>
  );
}

export function BookMock({ petName = "Biscuit" }: { petName?: string }) {
  return (
    <figure aria-label={`Two pages from a storybook about ${petName}`} className="relative mx-auto w-full max-w-xl">
      <div className="grid overflow-hidden rounded-2xl border border-line bg-surface sm:grid-cols-2 shadow-[0_24px_48px_rgba(28,27,24,0.08)]">
        <div className="border-b border-line p-6 sm:border-b-0 sm:border-r">
          <svg viewBox="0 0 200 200" className="h-auto w-full" role="img" aria-label="Illustration of a golden dog running across a meadow">
            <rect width="200" height="200" rx="12" fill="#f3ead8" />
            <circle cx="150" cy="52" r="22" fill="#f6dfae" />
            <path d="M0 140 C60 118 120 124 200 136 V200 H0Z" fill="#a9bba5" />
            {/* simple dog in motion */}
            <g transform="translate(58 104)">
              <ellipse cx="40" cy="22" rx="30" ry="14" fill="#d9a35a" />
              <circle cx="72" cy="10" r="12" fill="#d9a35a" />
              <path d="M76 2 l10 -8 l-2 12z" fill="#b97f3a" />
              <circle cx="76" cy="9" r="1.8" fill="#1c1b18" />
              <path d="M12 20 q-14 -10 -18 -2" stroke="#d9a35a" strokeWidth="6" fill="none" strokeLinecap="round" />
              <path d="M22 32 l-8 14 M34 34 l-2 14 M52 34 l6 13 M62 32 l10 11" stroke="#b97f3a" strokeWidth="5" strokeLinecap="round" />
            </g>
          </svg>
        </div>
        <div className="flex flex-col justify-between p-6">
          <div>
            <p className="caption-4 uppercase tracking-wider text-muted">Page 4</p>
            <p className="mt-3 body-2 text-ink">
              Every morning, {petName} waited by the blue door. The moment it opened, she ran to the big oak at the end of the field, as if she had something important to tell it.
            </p>
          </div>
          <p className="caption-5 text-muted">Written from your own answers</p>
        </div>
      </div>
    </figure>
  );
}

export function VideoMock({ petName = "Biscuit" }: { petName?: string }) {
  return (
    <figure aria-label={`A frame from a memorial video for ${petName}`} className="relative mx-auto w-full max-w-xl">
      <div className="overflow-hidden rounded-2xl bg-dusk shadow-[0_24px_48px_rgba(28,27,24,0.12)]">
        <svg viewBox="0 0 320 180" className="h-auto w-full" role="img" aria-label="Video frame with a softly lit photo and a line of story text">
          <rect width="320" height="180" fill="#2b2a33" />
          <rect x="60" y="22" width="200" height="112" rx="8" fill="#3a3843" />
          <circle cx="132" cy="70" r="26" fill="#d9a35a" opacity="0.9" />
          <path d="M60 120 C110 96 170 100 260 112 V134 H60Z" fill="#59665a" />
          <text x="160" y="156" textAnchor="middle" fontSize="10" fill="#f6f3ec" fontFamily="Manrope Variable, sans-serif">
            She found us on a rainy Tuesday in 2011.
          </text>
        </svg>
        <div className="flex items-center gap-3 px-4 py-3">
          <span className="h-2 w-2 rounded-full bg-lantern" />
          <div className="h-1 flex-1 rounded-full bg-white/15">
            <div className="h-1 w-1/3 rounded-full bg-lantern" />
          </div>
          <span className="caption-5 text-paper/70">0:52 / 2:40</span>
        </div>
      </div>
    </figure>
  );
}

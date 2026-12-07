import { bloomStage, flowerVariants, type GardenTheme, type Season } from "@/content/gifts";

/* A memorial garden drawn in SVG. Pure and deterministic: the same gifts always land in the same
   places, so the garden feels like a real place that grows. Works on the server and the client. */

export type SceneGift = { id: string; kind: string; variant: string | null; giver_name: string; note: string | null; created_at: string };

const W = 1200;
const H = 620;

type Palette = { skyTop: string; skyBottom: string; far: string; ground: string; groundDark: string; leaf: string; leafLight: string; trunk: string; accent: string };

const PALETTES: Record<Season, Palette> = {
  spring: { skyTop: "#cfe3f0", skyBottom: "#fde7d6", far: "#b9d3a6", ground: "#a9cf86", groundDark: "#8fbb6e", leaf: "#7fb069", leafLight: "#a5cf8a", trunk: "#7a5a43", accent: "#f2a7bb" },
  summer: { skyTop: "#9fc8e8", skyBottom: "#fbd7a4", far: "#9cc58a", ground: "#8cc06a", groundDark: "#73a957", leaf: "#4f8a4b", leafLight: "#77ab5e", trunk: "#6b4d38", accent: "#f7d26a" },
  autumn: { skyTop: "#d9b8c8", skyBottom: "#f6c79a", far: "#c9b07a", ground: "#c7b06a", groundDark: "#a99452", leaf: "#d07a3b", leafLight: "#e3a33f", trunk: "#6b4a35", accent: "#c4552d" },
  winter: { skyTop: "#c9d6e6", skyBottom: "#efe9f1", far: "#dfe5ec", ground: "#eef1f4", groundDark: "#d9e0e8", leaf: "#93a39a", leafLight: "#b9c4bd", trunk: "#6e5b52", accent: "#ffffff" },
};

/** Small deterministic hash of a string to [0, 1). */
function rand(seed: string, salt = 0): number {
  let h = 2166136261 ^ salt;
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619);
  h = Math.imul(h ^ (h >>> 15), 2246822507);
  h = Math.imul(h ^ (h >>> 13), 3266489909);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

type Placed = SceneGift & { x: number; y: number; s: number; stage: 0 | 1 | 2 | 3 };

/** Places gifts in the garden bed, back to front, so 100 or 400 gifts still look composed. */
function place(gifts: SceneGift[], theme: GardenTheme): Placed[] {
  const bed = theme === "home" ? { top: 430, bottom: 590, left: 220, right: 980 } : theme === "sea" ? { top: 410, bottom: 600, left: 60, right: 1140 } : { top: 400, bottom: 600, left: 60, right: 1140 };
  const crowd = Math.max(0.62, 1 - Math.max(0, gifts.length - 50) / 450);
  const now = Date.now();
  return gifts
    .map((g) => {
      let x = bed.left + rand(g.id, 1) * (bed.right - bed.left);
      const t = rand(g.id, 2);
      const y = bed.top + Math.sqrt(t) * (bed.bottom - bed.top);
      if (theme === "home") {
        // keep gifts on the oval rug
        const cx = (bed.left + bed.right) / 2;
        const ry = (y - bed.top) / (bed.bottom - bed.top);
        const half = ((bed.right - bed.left) / 2) * (0.55 + 0.45 * Math.sin(Math.PI * Math.min(1, ry * 0.9 + 0.1)));
        x = cx + (x - cx) * (half / ((bed.right - bed.left) / 2));
      }
      if (g.kind === "porchlight") x = rand(g.id, 3) < 0.5 ? 70 + rand(g.id, 4) * 120 : W - 70 - rand(g.id, 4) * 120;
      const depth = (y - bed.top) / (bed.bottom - bed.top);
      return { ...g, x, y, s: (0.62 + depth * 0.5) * crowd * (g.kind === "flower" ? 1.3 : 1), stage: g.kind === "flower" ? bloomStage(g.created_at, now) : 3 };
    })
    .sort((a, b) => a.y - b.y);
}

function Flower({ g, sway }: { g: Placed; sway: boolean }) {
  const v = flowerVariants.find((f) => f.id === g.variant) ?? flowerVariants[0];
  const stem = 46 + rand(g.id, 5) * 18;
  const open = [0.25, 0.5, 0.78, 1][g.stage];
  const r = 11 * open;
  const petals = g.stage === 0 ? 0 : v.id === "sunflower" ? 12 : v.id === "daisy" ? 10 : 6;
  return (
    <g className={sway ? "gd-sway" : undefined} style={sway ? { animationDelay: `${-rand(g.id, 6) * 6}s` } : undefined}>
      <path d={`M0 0 Q ${4 - rand(g.id, 7) * 8} ${-stem / 2} 0 ${-stem}`} stroke="#5e8b4a" strokeWidth="2.4" fill="none" strokeLinecap="round" />
      <path d={`M0 ${-stem * 0.35} q -12 -4 -15 -14 q 11 1 15 14z`} fill="#6f9e57" />
      <path d={`M0 ${-stem * 0.55} q 12 -4 14 -13 q -10 1 -14 13z`} fill="#6f9e57" />
      <g transform={`translate(0 ${-stem})`}>
        {v.id === "lavender" ? (
          [0, 1, 2, 3, 4, 5].slice(0, 2 + g.stage * 1.4).map((i) => <ellipse key={i} cx={i % 2 ? 2.5 : -2.5} cy={-i * 5} rx="3" ry="4" fill={v.petal} />)
        ) : v.id === "tulip" && g.stage > 0 ? (
          <path d={`M${-9 * open} 0 Q ${-11 * open} ${-16 * open} ${-4 * open} ${-20 * open} L0 ${-14 * open} L${4 * open} ${-20 * open} Q ${11 * open} ${-16 * open} ${9 * open} 0 Q 0 ${6 * open} ${-9 * open} 0Z`} fill={v.petal} />
        ) : g.stage === 0 ? (
          <ellipse cx="0" cy="-5" rx="4" ry="7" fill="#7fae5e" stroke={v.petal} strokeWidth="1.5" />
        ) : (
          <>
            {Array.from({ length: petals }, (_, i) => {
              const a = (i / petals) * Math.PI * 2;
              return <ellipse key={i} cx={Math.cos(a) * r * 0.75} cy={Math.sin(a) * r * 0.75} rx={r * 0.62} ry={r * 0.36} transform={`rotate(${(a * 180) / Math.PI} ${Math.cos(a) * r * 0.75} ${Math.sin(a) * r * 0.75})`} fill={v.petal} stroke="rgba(0,0,0,0.06)" strokeWidth="0.6" />;
            })}
            <circle r={r * 0.38} fill={v.center} />
          </>
        )}
      </g>
    </g>
  );
}

function Candle({ g }: { g: Placed }) {
  return (
    <g>
      <circle cy="-30" r="22" fill="url(#gd-glow)" className="gd-flicker" style={{ animationDelay: `${-rand(g.id, 8) * 3}s` }} />
      <rect x="-6" y="-24" width="12" height="24" rx="2" fill="#fbf3e2" stroke="#e6d6b8" />
      <path d="M0 -24 v -4" stroke="#5b4636" strokeWidth="1.2" />
      <path d="M0 -38 q 5 6 0 10 q -5 -4 0 -10z" fill="#ffc861" className="gd-flicker" />
    </g>
  );
}

function Heart({ g }: { g: Placed }) {
  const tilt = (rand(g.id, 9) - 0.5) * 30;
  return (
    <g transform={`rotate(${tilt})`}>
      <path d="M0 -4 C -14 -16 -14 -30 -4 -30 C 0 -30 0 -26 0 -24 C 0 -26 0 -30 4 -30 C 14 -30 14 -16 0 -4Z" fill="#e8778f" stroke="#c4566f" strokeWidth="1" />
      <path d="M-6 -25 q -3 2 -2 6" stroke="#fff" strokeOpacity="0.6" strokeWidth="2" fill="none" strokeLinecap="round" />
    </g>
  );
}

function Porchlight({ g }: { g: Placed }) {
  return (
    <g>
      <circle cy="-92" r="40" fill="url(#gd-glow)" className="gd-flicker" style={{ animationDelay: `${-rand(g.id, 10) * 3}s` }} />
      <rect x="-3" y="-80" width="6" height="80" fill="#4a3a33" />
      <path d="M-14 -80 h 28" stroke="#4a3a33" strokeWidth="4" strokeLinecap="round" />
      <path d="M-11 -82 l 3 -22 h 16 l 3 22z" fill="#ffd98a" stroke="#4a3a33" strokeWidth="2.5" />
      <path d="M-12 -104 h 24 l -4 -6 h -16z" fill="#4a3a33" />
    </g>
  );
}

function Scenery({ theme, season, p }: { theme: GardenTheme; season: Season; p: Palette }) {
  const snow = season === "winter";
  if (theme === "home") {
    return (
      <g>
        <rect width={W} height={H} fill={snow ? "#efe7e2" : "#f4e6d8"} />
        {/* window with the season outside */}
        <g transform="translate(720 70)">
          <rect width="320" height="250" rx="10" fill={p.skyTop} />
          <rect y="150" width="320" height="100" fill={p.far} />
          <circle cx="240" cy="70" r="28" fill="#fff6dc" opacity="0.9" />
          <path d="M0 125 h320 M160 0 v250" stroke="#fffaf3" strokeWidth="10" />
          <rect width="320" height="250" rx="10" fill="none" stroke="#fffaf3" strokeWidth="14" />
          <rect x="-20" y="250" width="360" height="22" rx="6" fill="#e7d3bd" />
          <g transform="translate(40 250)">
            <path d="M-18 0 l6 -34 h24 l6 34z" fill="#c9805e" />
            <path d="M0 -34 q -26 -30 -6 -60 q 14 24 6 60 q 24 -26 34 -12 q -14 10 -34 12" fill={p.leaf} />
          </g>
        </g>
        <rect y="380" width={W} height={H - 380} fill="#d9b994" />
        {Array.from({ length: 9 }, (_, i) => (
          <path key={i} d={`M0 ${400 + i * 26} H${W}`} stroke="#c8a57f" strokeWidth="2" />
        ))}
        <ellipse cx="600" cy="515" rx="420" ry="95" fill="#c98f8f" />
        <ellipse cx="600" cy="515" rx="390" ry="80" fill="none" stroke="#f3d8c7" strokeWidth="5" strokeDasharray="2 14" />
      </g>
    );
  }
  if (theme === "sea") {
    return (
      <g>
        <rect width={W} height={H} fill="url(#gd-sky)" />
        <circle cx="880" cy="200" r="46" fill="#fff6dc" opacity={snow ? 0.6 : 0.9} />
        <rect y="290" width={W} height="120" fill={snow ? "#9fb3c6" : "#7fb3cf"} />
        {Array.from({ length: 7 }, (_, i) => (
          <path key={i} className="gd-wave" style={{ animationDelay: `${-i * 0.9}s` }} d={`M${-100 + i * 40} ${310 + i * 14} q 60 -8 120 0 t 120 0 t 120 0 t 120 0 t 120 0 t 120 0 t 120 0 t 120 0 t 120 0 t 120 0 t 120 0`} stroke="#ffffff" strokeOpacity="0.45" strokeWidth="2" fill="none" />
        ))}
        <path d={`M0 380 Q 300 350 600 375 T ${W} 370 V${H} H0Z`} fill={snow ? "#f1ede8" : "#ecd3a6"} />
        <path d={`M0 430 Q 400 400 800 425 T ${W} 420 V${H} H0Z`} fill={snow ? "#e9e3dc" : "#e3c48f"} />
        {Array.from({ length: 16 }, (_, i) => {
          const x = 30 + i * 76 + rand(`dune${i}`) * 30;
          return <path key={i} className="gd-sway" style={{ animationDelay: `${-i * 0.4}s` }} d={`M${x} 400 q -6 -30 -14 -44 M${x} 400 q 2 -36 6 -52 M${x} 400 q 8 -26 18 -38`} stroke={p.leaf} strokeWidth="2.5" fill="none" strokeLinecap="round" />;
        })}
      </g>
    );
  }
  // park
  return (
    <g>
      <rect width={W} height={H} fill="url(#gd-sky)" />
      <circle cx="930" cy="150" r="44" fill="#fff6dc" opacity={snow ? 0.6 : 0.9} />
      <path d={`M0 330 Q 220 250 460 300 T 900 280 T ${W} 300 V${H} H0Z`} fill={p.far} />
      <path d={`M0 380 Q 300 330 640 370 T ${W} 360 V${H} H0Z`} fill={p.ground} />
      <path d={`M520 ${H} Q 560 470 620 400 Q 650 370 700 360`} stroke={snow ? "#e3e7ec" : "#e7d3ad"} strokeWidth="70" fill="none" strokeLinecap="round" opacity="0.9" />
      {/* the old oak */}
      <g transform="translate(170 370)">
        <path d="M-12 0 C -10 -60 -16 -110 -4 -150 L 10 -150 C 18 -110 12 -60 14 0Z" fill={p.trunk} />
        <path d="M0 -120 q -40 -20 -70 -10 M4 -135 q 40 -30 80 -20" stroke={p.trunk} strokeWidth="8" fill="none" strokeLinecap="round" />
        {season === "winter" ? (
          <path d="M-70 -130 q -10 -20 -24 -26 M80 -155 q 14 -18 30 -20 M0 -150 q -6 -30 6 -50" stroke={p.trunk} strokeWidth="4" fill="none" strokeLinecap="round" />
        ) : (
          <g className="gd-sway-slow">
            <circle cx="-60" cy="-160" r="62" fill={p.leaf} />
            <circle cx="30" cy="-190" r="74" fill={p.leaf} />
            <circle cx="95" cy="-150" r="54" fill={p.leaf} />
            <circle cx="0" cy="-140" r="56" fill={p.leafLight} opacity="0.6" />
            {season === "spring"
              ? Array.from({ length: 26 }, (_, i) => <circle key={i} cx={-100 + rand(`bl${i}`) * 230} cy={-240 + rand(`bl${i}`, 2) * 140} r="4" fill={p.accent} />)
              : null}
          </g>
        )}
      </g>
      {/* a bench */}
      <g transform="translate(1000 385)">
        <rect x="-60" y="-34" width="120" height="10" rx="3" fill="#8a6447" />
        <rect x="-60" y="-20" width="120" height="8" rx="3" fill="#8a6447" />
        <path d="M-50 -12 v 14 M50 -12 v 14" stroke="#5c4433" strokeWidth="6" />
      </g>
    </g>
  );
}

export function GardenScene({
  gifts,
  theme,
  season,
  petName,
  resting = false,
  highlightId,
}: {
  gifts: SceneGift[];
  theme: GardenTheme;
  season: Season;
  petName: string;
  resting?: boolean;
  highlightId?: string | null;
}) {
  const p = PALETTES[season];
  const placed = place(gifts, theme);
  const animate = placed.length <= 80; // keep big gardens light
  const flowers = gifts.filter((g) => g.kind === "flower").length;
  const label = `${petName}'s garden in ${season}, with ${flowers} ${flowers === 1 ? "flower" : "flowers"} and ${gifts.length - flowers} other gifts from visitors.`;

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="block h-auto w-full" role="img" aria-label={label}>
      <defs>
        <linearGradient id="gd-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={p.skyTop} />
          <stop offset="1" stopColor={p.skyBottom} />
        </linearGradient>
        <radialGradient id="gd-glow">
          <stop offset="0" stopColor="#ffd98a" stopOpacity="0.75" />
          <stop offset="0.45" stopColor="#ffd98a" stopOpacity="0.22" />
          <stop offset="1" stopColor="#ffd98a" stopOpacity="0" />
        </radialGradient>
      </defs>
      <g style={resting ? { filter: "saturate(0.45)" } : undefined}>
        <Scenery theme={theme} season={season} p={p} />
        {placed.map((g) => (
          <g key={g.id} transform={`translate(${g.x.toFixed(1)} ${g.y.toFixed(1)}) scale(${g.s.toFixed(3)})`} className={g.id === highlightId ? "gd-new" : undefined}>
            <title>
              {`${g.kind === "flower" ? (flowerVariants.find((f) => f.id === g.variant)?.label ?? "A flower") : g.kind === "porchlight" ? "A porchlight" : g.kind === "candle" ? "A candle" : "A heart"} from ${g.giver_name}${g.note ? `: ${g.note}` : ""}`}
            </title>
            {g.kind === "flower" ? <Flower g={g} sway={animate} /> : g.kind === "candle" ? <Candle g={g} /> : g.kind === "porchlight" ? <Porchlight g={g} /> : <Heart g={g} />}
          </g>
        ))}
        {season === "winter" && theme !== "home"
          ? Array.from({ length: 24 }, (_, i) => (
              <circle key={i} className="gd-snow" cx={rand(`sn${i}`) * W} cy={-10} r={1.5 + rand(`sn${i}`, 2) * 2} fill="#fff" style={{ animationDelay: `${-rand(`sn${i}`, 3) * 12}s`, animationDuration: `${10 + rand(`sn${i}`, 4) * 8}s` }} />
            ))
          : null}
        {season === "autumn" && theme === "park"
          ? Array.from({ length: 10 }, (_, i) => (
              <ellipse key={i} className="gd-leaf" cx={60 + rand(`lf${i}`) * 300} cy={120} rx="5" ry="3" fill={i % 2 ? p.leaf : p.leafLight} style={{ animationDelay: `${-rand(`lf${i}`, 2) * 10}s` }} />
            ))
          : null}
      </g>
      {resting ? (
        <g>
          <rect x="360" y="250" width="480" height="70" rx="35" fill="#fff8ef" opacity="0.9" />
          <text x="600" y="293" textAnchor="middle" fontSize="22" fill="#3a2245" fontFamily="var(--font-sans)">
            The garden is resting. Every gift is kept safe.
          </text>
        </g>
      ) : null}
    </svg>
  );
}

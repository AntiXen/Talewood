/* A short film for the memorial, made with Remotion: the garden opens with the pet's name, each photo
   drifts slowly (a Ken Burns move) with a line from the family's own words, and the film closes in
   the garden by lamplight. It plays in the page with the Remotion Player; nothing is rendered on a
   server yet. */

import { AbsoluteFill, Easing, Img, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { TransitionSeries, linearTiming } from "@remotion/transitions";
import { fade } from "@remotion/transitions/fade";
import { gardenSrc } from "@/components/garden/asset";
import type { Season } from "@/content/gifts";

export type FilmProps = {
  name: string;
  years: string | null;
  season: Season;
  photos: string[];
  /** One short line from the family per photo, in order. */
  lines: string[];
};

export const FILM = { fps: 30, width: 1280, height: 720, open: 4.2, photo: 4.6, close: 6, fade: 0.7 };

export function filmFrames(p: Pick<FilmProps, "photos">) {
  const n = p.photos.length;
  const { fps } = FILM;
  const total = FILM.open + n * FILM.photo + FILM.close - (n + 1) * FILM.fade;
  return Math.round(total * fps);
}

const serif = "Fraunces, Georgia, serif";
const ease = Easing.bezier(0.22, 1, 0.36, 1);
const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

/** The garden painting with the oak, drifting in very slightly. */
function Garden({ season, dim = 0 }: { season: Season; dim?: number }) {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  return (
    <AbsoluteFill style={{ backgroundColor: "#cfe0c4", overflow: "hidden" }}>
      <Img
        src={gardenSrc(`scene-${season}`)}
        style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", scale: interpolate(frame, [0, durationInFrames], [1.02, 1.1]) }}
      />
      <Img
        src={gardenSrc(`tree-${season}`)}
        style={{
          position: "absolute",
          left: "50%",
          bottom: "6%",
          height: "86%",
          translate: "-50% 0",
          scale: interpolate(frame, [0, durationInFrames], [1, 1.06]),
          transformOrigin: "50% 100%",
        }}
      />
      {dim ? <AbsoluteFill style={{ backgroundColor: `rgba(42,30,70,${dim})`, mixBlendMode: "multiply" }} /> : null}
    </AbsoluteFill>
  );
}

function Opening({ name, years, season }: FilmProps) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  return (
    <AbsoluteFill>
      <Garden season={season} />
      <AbsoluteFill style={{ background: "linear-gradient(180deg, rgba(255,248,239,0.75) 0%, rgba(255,248,239,0) 45%)" }} />
      <AbsoluteFill style={{ alignItems: "center", paddingTop: 70, textAlign: "center", color: "#3a2245" }}>
        <div style={{ fontFamily: "Manrope, system-ui, sans-serif", fontSize: 20, letterSpacing: 6, textTransform: "uppercase", opacity: interpolate(frame, [0.3 * fps, 1.2 * fps], [0, 0.8], { ...clamp, easing: ease }) }}>
          In loving memory
        </div>
        <div
          style={{
            fontFamily: serif,
            fontSize: 108,
            fontWeight: 500,
            lineHeight: 1.05,
            marginTop: 10,
            opacity: interpolate(frame, [0.6 * fps, 1.8 * fps], [0, 1], { ...clamp, easing: ease }),
            translate: `0 ${interpolate(frame, [0.6 * fps, 1.8 * fps], [24, 0], { ...clamp, easing: ease })}px`,
          }}
        >
          {name}
        </div>
        {years ? (
          <div style={{ fontFamily: serif, fontSize: 30, marginTop: 6, opacity: interpolate(frame, [1.4 * fps, 2.4 * fps], [0, 0.85], { ...clamp, easing: ease }) }}>{years}</div>
        ) : null}
      </AbsoluteFill>
    </AbsoluteFill>
  );
}

function Photo({ src, line, index }: { src: string; line?: string; index: number }) {
  const frame = useCurrentFrame();
  const { durationInFrames, fps } = useVideoConfig();
  // alternate the slow move so the film breathes: in, out, drift left, drift right
  const k = index % 4;
  const s = k === 1 ? [1.16, 1.04] : [1.04, 1.16];
  const x = k === 2 ? [2, -2] : k === 3 ? [-2, 2] : [0, 0];
  return (
    <AbsoluteFill style={{ backgroundColor: "#2a1e2e", overflow: "hidden" }}>
      {/* the same photo, blurred, fills the frame behind portrait shots */}
      <Img src={src} style={{ position: "absolute", inset: "-5%", width: "110%", height: "110%", objectFit: "cover", filter: "blur(30px) brightness(0.7)" }} />
      <Img
        src={src}
        style={{
          position: "absolute",
          inset: 0,
          width: "100%",
          height: "100%",
          objectFit: "contain",
          scale: interpolate(frame, [0, durationInFrames], s),
          translate: `${interpolate(frame, [0, durationInFrames], x)}% 0`,
          filter: "saturate(1.05) sepia(0.06)",
        }}
      />
      <AbsoluteFill style={{ background: "radial-gradient(ellipse at center, rgba(0,0,0,0) 55%, rgba(20,10,25,0.45) 100%)" }} />
      {line ? (
        <AbsoluteFill style={{ justifyContent: "flex-end", alignItems: "center", paddingBottom: 54 }}>
          <div
            style={{
              maxWidth: 940,
              padding: "16px 28px",
              borderRadius: 22,
              backgroundColor: "rgba(255,248,239,0.88)",
              color: "#3a2245",
              fontFamily: serif,
              fontSize: 32,
              lineHeight: 1.35,
              textAlign: "center",
              opacity: interpolate(frame, [0.6 * fps, 1.3 * fps, durationInFrames - 0.9 * fps, durationInFrames - 0.3 * fps], [0, 1, 1, 0], { ...clamp, easing: ease }),
              translate: `0 ${interpolate(frame, [0.6 * fps, 1.3 * fps], [14, 0], { ...clamp, easing: ease })}px`,
            }}
          >
            {line}
          </div>
        </AbsoluteFill>
      ) : null}
    </AbsoluteFill>
  );
}

function Closing({ name, years, season }: FilmProps) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const glow = 0.75 + Math.sin(frame / 5) * 0.08 + Math.sin(frame / 2.3) * 0.05;
  return (
    <AbsoluteFill>
      <Garden season={season} dim={interpolate(frame, [0, 1.2 * fps], [0, 0.66], { ...clamp, easing: ease })} />
      {/* a porchlight left on */}
      <Img src={gardenSrc("porchlight")} style={{ position: "absolute", left: "22%", bottom: "8%", height: "34%" }} />
      <div
        style={{
          position: "absolute",
          left: "22%",
          bottom: "8%",
          width: 360,
          height: 360,
          translate: "-8% 0",
          marginBottom: 40,
          borderRadius: "50%",
          background: "radial-gradient(circle, rgba(255,205,130,0.75) 0%, rgba(255,180,110,0.25) 35%, rgba(255,170,90,0) 70%)",
          mixBlendMode: "screen",
          opacity: interpolate(frame, [1 * fps, 2.5 * fps], [0, glow], clamp),
        }}
      />
      <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", textAlign: "center", color: "#fff8ef" }}>
        <div
          style={{
            fontFamily: serif,
            fontSize: 76,
            fontWeight: 500,
            textShadow: "0 2px 6px rgba(20,10,30,0.55), 0 6px 40px rgba(20,10,30,0.6)",
            opacity: interpolate(frame, [1.4 * fps, 2.6 * fps], [0, 1], { ...clamp, easing: ease }),
          }}
        >
          Forever running free
        </div>
        <div style={{ fontFamily: serif, fontSize: 32, marginTop: 12, opacity: interpolate(frame, [2.2 * fps, 3.2 * fps], [0, 0.9], { ...clamp, easing: ease }) }}>
          {name}
          {years ? ` · ${years}` : ""}
        </div>
        <div style={{ fontFamily: "Manrope, system-ui, sans-serif", fontSize: 16, letterSpacing: 4, textTransform: "uppercase", marginTop: 40, opacity: interpolate(frame, [3 * fps, 4 * fps], [0, 0.6], clamp) }}>
          Talewood
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
}

export function MemorialFilm(props: FilmProps) {
  const { fps } = FILM;
  const t = linearTiming({ durationInFrames: Math.round(FILM.fade * fps) });
  const photos = props.photos.length ? props.photos : [];
  return (
    <TransitionSeries>
      <TransitionSeries.Sequence durationInFrames={Math.round(FILM.open * fps)}>
        <Opening {...props} />
      </TransitionSeries.Sequence>
      {photos.flatMap((src, i) => [
        <TransitionSeries.Transition key={`t${i}`} presentation={fade()} timing={t} />,
        <TransitionSeries.Sequence key={`p${i}`} durationInFrames={Math.round(FILM.photo * fps)}>
          <Photo src={src} line={props.lines[i]} index={i} />
        </TransitionSeries.Sequence>,
      ])}
      <TransitionSeries.Transition presentation={fade()} timing={t} />
      <TransitionSeries.Sequence durationInFrames={Math.round(FILM.close * fps)}>
        <Closing {...props} />
      </TransitionSeries.Sequence>
    </TransitionSeries>
  );
}


"use client";

import { Player } from "@remotion/player";
import { FILM, MemorialFilm, filmFrames, type FilmProps } from "./memorial-film";

/** Loaded only when someone presses play, so the memorial page stays light. */
export default function FilmPlayer(props: FilmProps) {
  return (
    <Player
      component={MemorialFilm}
      inputProps={props}
      durationInFrames={filmFrames(props)}
      fps={FILM.fps}
      compositionWidth={FILM.width}
      compositionHeight={FILM.height}
      controls
      autoPlay
      clickToPlay
      allowFullscreen
      style={{ width: "100%", aspectRatio: "16 / 9" }}
    />
  );
}

/* Kept apart from the film itself, so server pages can use it without loading Remotion. */

/** Short lines from the family's answers, one per photo, in the order a story would tell them. */
export function filmLines(answers: Partial<Record<string, string>>, count: number): string[] {
  const out: string[] = [];
  for (const k of ["howMet", "favorites", "perfectDay", "themness", "message"]) {
    const text = (answers[k] ?? "").replace(/\s+/g, " ").trim();
    if (!text) continue;
    for (const s of text.match(/[^.!?]+[.!?]*/g) ?? []) {
      const line = s.trim();
      if (line.length < 4) continue;
      out.push(line.length > 110 ? `${line.slice(0, 107).replace(/\s+\S*$/, "")}…` : line);
      if (out.length >= count) return out;
    }
  }
  return out;
}

/** Length of the film in seconds for this many photos (matches FILM in memorial-film.tsx). */
export function filmSeconds(photos: number) {
  return 4.2 + photos * 4.6 + 6 - (photos + 1) * 0.7;
}

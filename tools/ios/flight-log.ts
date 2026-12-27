/** One line of the test build's flight log (`ios/App/App/FlightRecorder.swift`). */
export type FlightNote = { at: string; launch: string; kind: string } & Record<string, unknown>;

/**
 * "page-died": iOS killed the web page and the app loaded it again.
 * "app-died": the whole app stopped while on screen.
 */
export type Ending = { cause: "page-died" | "app-died"; last: FlightNote; before: FlightNote[] };

function isNote(value: unknown): value is FlightNote {
  return typeof value === "object" && value !== null &&
    "at" in value && typeof value.at === "string" &&
    "launch" in value && typeof value.launch === "string" &&
    "kind" in value && typeof value.kind === "string";
}

/** A line cut short by a crash is skipped, not fatal. */
export function parseFlightLog(text: string): FlightNote[] {
  return text.split("\n").flatMap((line) => {
    try {
      const value: unknown = JSON.parse(line);
      return isNote(value) ? [value] : [];
    } catch { return []; }
  });
}

/** Finds each page start that nothing explains: no page end, and no trip to the background. */
export function findEndings(notes: ReadonlyArray<FlightNote>, keep = 40): Ending[] {
  const endings: Ending[] = [];
  let away = false; let ended = false;
  notes.forEach((note, index) => {
    const last = notes[index - 1];
    if (note.kind === "page-start" && last !== undefined) {
      const samePlay = note.launch === last.launch;
      if (!ended && !(away && !samePlay))
        endings.push({ cause: samePlay ? "page-died" : "app-died", last,
          before: notes.slice(Math.max(0, index - keep), index) });
      if (!samePlay) away = false;
      ended = false;
    }
    if (note.kind === "background") away = true;
    if (note.kind === "foreground") away = false;
    if (note.kind === "page-end" || note.kind === "app-end") ended = true;
  });
  return endings;
}

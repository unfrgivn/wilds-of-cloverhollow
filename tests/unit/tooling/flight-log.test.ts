import { describe, expect, it } from "vitest";
import { findEndings, parseFlightLog, type FlightNote } from "../../../tools/ios/flight-log";

const notes = (launch: string, ...kinds: string[]): FlightNote[] =>
  kinds.map((kind) => ({ at: "2026-12-27T16:00:00Z", launch, kind }));
const causes = (log: FlightNote[]): string[] => findEndings(log).map(({ cause }) => cause);

describe("flight log", () => {
  it("skips blank, foreign and cut-off lines", () => {
    const [note] = notes("a", "sample");
    expect(parseFlightLog(`${JSON.stringify(note)}\n\n{"kind":1}\n{"at":"20`)).toEqual([note]);
  });

  it("calls a second page in one launch a dead page, and keeps what led up to it", () => {
    const log = notes("a", "page-start", "sample", "tap", "page-start", "sample");
    expect(findEndings(log, 2)).toEqual([
      { cause: "page-died", last: log[2], before: [log[1], log[2]] },
    ]);
  });

  it("calls a new launch a dead app only if the last one was on screen", () => {
    expect(causes([...notes("a", "page-start", "sample"), ...notes("b", "page-start")]))
      .toEqual(["app-died"]);
    expect(causes([...notes("a", "page-start", "background"), ...notes("b", "page-start")]))
      .toEqual([]);
    expect(causes([...notes("a", "page-start", "background", "foreground", "sample"),
      ...notes("b", "page-start")])).toEqual(["app-died"]);
  });

  it("leaves out pages that ended on purpose", () => {
    expect(causes(notes("a", "page-start", "page-end", "page-start"))).toEqual([]);
    expect(causes([...notes("a", "page-start", "app-end"), ...notes("b", "page-start")]))
      .toEqual([]);
  });

  it("still sees a page that died in the background", () => {
    expect(causes(notes("a", "page-start", "background", "foreground", "page-start")))
      .toEqual(["page-died"]);
  });
});

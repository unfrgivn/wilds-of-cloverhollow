import { describe, expect, it } from "vitest";
import { canSew, lettersWide, setType } from "../../../src/wool/lettering.js";
import { loadContent } from "../../../src/content/load";

describe("embroidered signs", () => {
  it("has a stitch for every letter of every place name", () => {
    const names = Object.values(loadContent().world.areas).map((area) => area.name);
    expect(names.filter((name) => !canSew(name))).toEqual([]);
  });

  it("breaks a long name at the space that evens its two lines, and makes it fit", () => {
    const short = setType("East Hall", 0.23, 2.4);
    expect(short).toEqual({ lines: ["EAST HALL"], size: 0.23 });
    const long = setType("Rosie's Flower Cottage", 0.23, 2.4);
    expect(long.lines).toEqual(["ROSIE'S FLOWER", "COTTAGE"]);
    const widths = long.lines.map((line) => lettersWide(line, long.size));
    expect(Math.max(...widths)).toBeLessThanOrEqual(2.4 + 1e-9);
  });
});

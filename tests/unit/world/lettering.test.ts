import { describe, expect, it } from "vitest";
import { canSew, fitType, lettersWide, setType } from "../../../src/wool/lettering.js";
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

  it("fills a sign of a given size, on two lines only where that makes the letters bigger", () => {
    expect(fitType("Fresh Bakes", 2.4, 0.4).lines).toEqual(["FRESH BAKES"]);
    const long = fitType("Willowbrook Crossing", 2.4, 0.6);
    expect(long.lines).toEqual(["WILLOWBROOK", "CROSSING"]);
    for (const line of long.lines) expect(lettersWide(line, long.size)).toBeLessThanOrEqual(2.4);
    expect(long.size * 2.71).toBeLessThanOrEqual(0.6);
  });

  it("keeps an arrow or a stroke on the line with its words", () => {
    const { lines } = fitType("< Clubhouse / Pass", 2.1, 0.4);
    for (const line of lines) expect(line).toMatch(/^[<A-Z].*[A-Z/]$/);
    expect(lines.length === 1 || lines.every((line) => /[A-Z]/.test(line))).toBe(true);
  });

  it("can stitch the arrows and scores that signs carry", () => {
    const signs = ["< Clubhouse / Pass", "Pier >", "42 : 38", "Clay & Color", "Milo's Loft"];
    expect(signs.filter((text) => !canSew(text))).toEqual([]);
  });
});

import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { TouchInput, tracePointer } from "../../src/platform/touch";
import { fluteIcon, lanternIcon, lassoIcon } from "../../src/ui/touch-controls";

describe("touch choice latch", () => {
  it("returns a choice for exactly one sample", () => {
    const input = new TouchInput();
    input.tapChoice(1);
    expect(input.sample().choose).toBe(1);
    expect(input.sample().choose).toBeUndefined();
  });
});

describe("trace pointer mapping", () => {
  const rect = { x: 40, y: 20, width: 200, height: 100 };
  it("maps offset corners and rounds", () => {
    expect(tracePointer({ x: 40, y: 20 }, rect)).toEqual({ x: 0, y: 0 });
    expect(tracePointer({ x: 240, y: 120 }, rect)).toEqual({ x: 1000, y: 1000 });
    expect(tracePointer({ x: 140.1, y: 69.9 }, rect)).toEqual({ x: 500, y: 499 });
  });
  it("clamps outside the square", () => {
    expect(tracePointer({ x: -10, y: 300 }, rect)).toEqual({ x: 0, y: 1000 });
  });
});

describe("touch tool SVG icons", () => {
  it("renders storybook lantern SVG on .touch-lantern instead of lantern.png", () => {
    expect(typeof lanternIcon).toBe("function");
    const ts = readFileSync("src/ui/touch-controls.ts", "utf8");
    const css = readFileSync("src/ui/touch-controls.css", "utf8");

    expect(ts).not.toMatch(/<text\b|createElementNS\([^)]*["']text["']/i);
    expect(ts).toContain("element.append(lanternIcon());");
    expect(ts).toContain('icon.setAttribute("class", "lantern-icon")');
    expect(ts).toContain("lantern-icon-handle");
    expect(ts).toContain("lantern-icon-cap");
    expect(ts).toContain("lantern-icon-glass");
    expect(ts).toContain("lantern-icon-shine");
    expect(ts).toContain("lantern-icon-glow");
    expect(ts).toContain("lantern-icon-outline");
    expect(ts).toContain("lantern-icon-star");
    expect(ts).toContain("lantern-icon-rays");
    expect(ts).toContain("lantern-icon-base");

    expect(css).not.toContain("lantern.png");
    expect(css).toMatch(/\.touch-lantern\s*\{[^}]*display:\s*inline-flex;/);
    expect(css).toMatch(/\.touch-lantern\s*\{[^}]*align-items:\s*center;/);
    expect(css).toMatch(/\.touch-lantern\s*\{[^}]*justify-content:\s*center;/);
    expect(css).toMatch(/\.touch-lantern svg\s*\{[^}]*width:\s*34px;[^}]*height:\s*34px;/);
    expect(css).toMatch(/\.lantern-icon-glow\s*\{[^}]*opacity:\s*0;/);
    expect(css).toMatch(/\.lantern-icon-star\s*\{[^}]*opacity:\s*0;/);
    expect(css).toMatch(/\.lantern-icon-rays\s*\{[^}]*opacity:\s*0;/);
    expect(css).toMatch(/\.touch-lantern\.is-on\s+\.lantern-icon-glow\s*\{[^}]*opacity:\s*1;/);
    expect(css).toMatch(/\.touch-lantern\.is-on\s+\.lantern-icon-star\s*\{[^}]*opacity:\s*1;/);
    expect(css).toMatch(/\.touch-lantern\.is-on\s+\.lantern-icon-rays\s*\{[^}]*opacity:\s*1;/);
  });

  it("renders painted wooden flute SVG on .touch-flute instead of a music note", () => {
    expect(typeof fluteIcon).toBe("function");
    const ts = readFileSync("src/ui/touch-controls.ts", "utf8");
    const css = readFileSync("src/ui/touch-controls.css", "utf8");

    expect(ts).not.toContain("♪");
    expect(ts).not.toMatch(/<text\b|createElementNS\([^)]*["']text["']/i);
    expect(ts).toContain("element.append(fluteIcon());");
    expect(ts).toContain('icon.setAttribute("class", "flute-icon")');
    expect(ts).toContain("flute-icon-body");
    expect(ts).toContain("flute-icon-band-coral");
    expect(ts).toContain("flute-icon-band-teal");
    expect(ts).toContain("flute-icon-lip");
    expect(ts).toContain("flute-icon-hole");

    expect(css).toMatch(/\.touch-flute\s*\{[^}]*display:\s*inline-flex;/);
    expect(css).toMatch(/\.touch-flute\s*\{[^}]*align-items:\s*center;/);
    expect(css).toMatch(/\.touch-flute\s*\{[^}]*justify-content:\s*center;/);
    expect(css).toMatch(/\.touch-flute svg\s*\{[^}]*width:\s*34px;[^}]*height:\s*34px;/);
  });

  it("renders rainbow lasso SVG with loop, knot, tail, and star across touch, card, battle", () => {
    expect(typeof lassoIcon).toBe("function");
    const touchTs = readFileSync("src/ui/touch-controls.ts", "utf8");
    const touchCss = readFileSync("src/ui/touch-controls.css", "utf8");
    const cardTs = readFileSync("src/ui/discovery-card.ts", "utf8");
    const battleTs = readFileSync("src/ui/battle.ts", "utf8");
    const battleMetersTs = readFileSync("src/ui/battle-meters.ts", "utf8");
    const battleIconSource = `${battleTs}\n${battleMetersTs}`;

    expect(touchTs).toContain("element.append(lassoIcon());");
    expect(touchTs).toContain("lasso-icon-loop");
    expect(touchTs).toContain("lasso-icon-tail");
    expect(touchTs).toContain("lasso-icon-knot");
    expect(touchTs).toContain("lasso-icon-cinch");
    expect(touchTs).toContain("lasso-icon-star");
    for (const band of ["coral", "gold", "mint", "sky", "lavender"]) {
      expect(touchTs).toContain(`"${band}"`);
      expect(touchCss).toContain(`.lasso-icon-band-${band}`);
    }
    expect(touchCss).toMatch(/\.touch-lasso svg\s*\{[^}]*width:\s*34px;[^}]*height:\s*34px;/);

    expect(cardTs).not.toContain("<text");
    expect(cardTs).toContain("#ef7e9d");
    expect(cardTs).toContain("#6cc98a");
    expect(cardTs).toContain("#b48be8");
    expect(cardTs).toContain("#f5cb5c");

    expect(battleIconSource).not.toContain("<text");
    expect(battleTs).toContain("battleLassoIcon()");
    expect(battleIconSource).toContain("battle-lasso-loop");
    expect(battleIconSource).toContain("battle-lasso-tail");
    expect(battleIconSource).toContain("battle-lasso-knot");
    expect(battleIconSource).toContain("battle-lasso-star");
  });
});

import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { loadContent } from "../../src/content/load";
import { createState } from "../../src/core";
import { REST_SPOTS } from "../../src/core/rest";
import { TouchInput, tracePointer } from "../../src/platform/touch";
import { computePromptScreenView } from "../../src/render/view-projections";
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
    const cardArtTs = readFileSync("src/ui/discovery-card-art.ts", "utf8");
    const cardIconSource = `${cardTs}\n${cardArtTs}`;
    const battleTs = readFileSync("src/ui/battle.ts", "utf8");
    const battleMetersTs = readFileSync("src/ui/battle-meters.ts", "utf8");
    const battleMeterIconsTs = readFileSync("src/ui/battle-meter-icons.ts", "utf8");
    const battleIconSource = `${battleTs}\n${battleMetersTs}\n${battleMeterIconsTs}`;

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

    expect(cardIconSource).not.toContain("<text");
    expect(cardIconSource).toContain("#ef7e9d");
    expect(cardIconSource).toContain("#6cc98a");
    expect(cardIconSource).toContain("#b48be8");
    expect(cardIconSource).toContain("#f5cb5c");

    expect(battleIconSource).not.toContain("<text");
    expect(battleTs).toContain("battleLassoIcon()");
    expect(battleIconSource).toContain("battle-lasso-loop");
    expect(battleIconSource).toContain("battle-lasso-tail");
    expect(battleIconSource).toContain("battle-lasso-knot");
    expect(battleIconSource).toContain("battle-lasso-star");
  });
});

describe("direct-touch replacements (no .touch-confirm / .touch-cancel)", () => {
  const { world } = loadContent();
  const camera = { x: 0, y: 0 };

  it("removes .touch-confirm and .touch-cancel while keeping TouchInput confirm/cancel", () => {
    const touchTs = readFileSync("src/ui/touch-controls.ts", "utf8");
    const touchCss = readFileSync("src/ui/touch-controls.css", "utf8");
    const creditsCss = readFileSync("src/ui/credits.css", "utf8");

    expect(touchTs).not.toContain('["confirm"');
    expect(touchTs).not.toContain('["cancel"');
    expect(touchCss).not.toContain(".touch-confirm");
    expect(touchCss).not.toContain(".touch-cancel");
    expect(creditsCss).not.toContain(".touch-cancel");
    expect(touchCss).toMatch(/:root\[data-touch="on"\]\s*\{\s*--touch-reserve-right:\s*0px;\s*\}/);

    // TouchInput itself still supports confirm/cancel for direct-touch UI callbacks.
    const input = new TouchInput();
    input.tapButton("confirm");
    expect(input.sample().confirm).toBe(true);
    expect(input.sample().confirm).toBe(false);
    input.setButton("cancel", true);
    expect(input.sample().cancel).toBe(true);
    input.setButton("cancel", false);
    expect(input.sample().cancel).toBe(false);
  });

  it("projects SIT/PET prompts on touch for benches, companions, and sanctuary critters", () => {
    const firstSpawn = (area: string): string => {
      const spawn = Object.keys(world.areas[area]?.spawns ?? {})[0];
      if (spawn === undefined) throw new Error(`Missing spawn in area ${area}`);
      return spawn;
    };

    // 1. Bench rest spot -> SIT on touch, hidden on desktop.
    const parkBench = REST_SPOTS.find((spot) => spot.id === "park-bench");
    if (parkBench === undefined) throw new Error("Missing park-bench");
    const atBench = {
      ...createState(world, { area: "park", spawn: firstSpawn("park"), seed: 7, party: [] }),
      player: { x: parkBench.x, y: parkBench.y },
      facing: "down" as const,
    };
    expect(computePromptScreenView(world, atBench, camera, 1280, 720, 1280, 720).visible).toBe(
      false,
    );
    const benchTouch = computePromptScreenView(world, atBench, camera, 1280, 720, 1280, 720, true);
    expect(benchTouch.visible).toBe(true);
    expect(benchTouch.label).toBe("SIT");

    // 2. Pettable companion (Maddie) -> PET on touch, hidden on desktop.
    const openPark = createState(world, {
      area: "park",
      spawn: firstSpawn("park"),
      seed: 7,
      party: ["maddie"],
    });
    const withMaddie = {
      ...openPark,
      player: { x: 420, y: 760 },
      facing: "down" as const,
      party: openPark.party.map((m) => (m.id === "maddie" ? { ...m, x: 420, y: 790 } : m)),
    };
    expect(computePromptScreenView(world, withMaddie, camera, 1280, 720, 1280, 720).visible).toBe(
      false,
    );
    const petTouch = computePromptScreenView(world, withMaddie, camera, 1280, 720, 1280, 720, true);
    expect(petTouch.visible).toBe(true);
    expect(petTouch.label).toBe("PET");

    // 3. Sanctuary calm critter -> PET on touch, hidden on desktop.
    const sanctuaryArea = world.areas.sanctuary;
    const frogNpc = sanctuaryArea?.npcs.find((npc) => npc.id === "sanctuary-frog");
    if (frogNpc === undefined) throw new Error("Missing sanctuary-frog");
    const sanctuaryBase = createState(world, {
      area: "sanctuary",
      spawn: firstSpawn("sanctuary"),
      seed: 7,
      party: [],
    });
    const nearCritter = {
      ...sanctuaryBase,
      critters: { ...sanctuaryBase.critters, "fountain-frog": "calm" as const },
      player: { x: frogNpc.point.x + 56, y: frogNpc.point.y },
      facing: "right" as const,
    };
    expect(
      computePromptScreenView(world, nearCritter, camera, 1280, 720, 1280, 720).visible,
    ).toBe(false);
    const critterTouch = computePromptScreenView(
      world, nearCritter, camera, 1280, 720, 1280, 720, true,
    );
    expect(critterTouch.visible).toBe(true);
    expect(critterTouch.label).toBe("PET");
  });

  it("mounts playground ride pills, cutscene hold-skip pill, and tappable fish Pack up", () => {
    const touchTs = readFileSync("src/ui/touch-controls.ts", "utf8");
    const touchCss = readFileSync("src/ui/touch-controls.css", "utf8");
    const fishTs = readFileSync("src/ui/fish.ts", "utf8");
    const fishCss = readFileSync("src/ui/fish.css", "utf8");
    const assetsTs = readFileSync("src/shell/assets.ts", "utf8");

    expect(touchTs).toContain("touch-ride-bar");
    expect(touchTs).toContain("touch-ride-pump");
    expect(touchTs).toContain("touch-ride-exit");
    expect(touchTs).toContain("touch-cutscene-skip");
    expect(touchTs).toContain('"Hold to Skip"');
    expect(touchCss).toContain(':root[data-playground="open"] .touch-ride-bar');
    expect(touchCss).toContain(':root[data-playground-pump="on"] .touch-ride-pump');
    expect(touchCss).toContain(':root[data-cutscene="open"] .touch-cutscene-skip');
    expect(touchCss).toContain(".touch-pill:focus-visible");

    expect(fishTs).toContain('element("button", "fish-escape", stage)');
    expect(fishTs).toContain('touchOn ? "Pack up"');
    expect(fishTs).toContain("event.stopPropagation()");
    expect(fishCss).toContain("pointer-events: auto;");
    expect(fishCss).toContain("touch-action: manipulation;");
    expect(assetsTs).toContain("onConfirmHold, onCancel");
  });
});

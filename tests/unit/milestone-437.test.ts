import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { REST_SPOTS } from "../../src/core/rest-spots-catalog";
import type { WeatherBiome } from "../../src/core/weather";
import { OVERWORLD_HEAL_BURST_POOL_SIZE } from "../../src/render/overworld-heal-vfx";
import {
  computeRestingAmbientMotes,
  REST_AMBIENT_MOTE_COUNT,
  REST_MOTE_TINTS,
} from "../../src/render/overworld-rest-vfx";
import { formatRestSpotName } from "../../src/ui/rest-plaque";
import { chunkGroups } from "../../vite.config";

function lineCount(filePath: string): number {
  return readFileSync(filePath, "utf8").trimEnd().split("\n").length;
}

function listTsFiles(dir: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) out.push(...listTsFiles(full));
    else if (full.endsWith(".ts")) out.push(full);
  }
  return out.sort();
}

function routeModule(modulePath: string): string | null {
  const ordered = [...chunkGroups].sort((a, b) => b.priority - a.priority);
  return ordered.find((group) => group.test.test(modulePath))?.name ?? null;
}

const ALL_BIOMES: readonly WeatherBiome[] = [
  "town",
  "coast",
  "alpine",
  "woods",
  "enchanted",
  "indoor",
];

describe(
  "Milestone 436: Cozy Rest-Spot Living Serenity (Biome Motes & Storybook Rest Plaque)",
  () => {
  it("evaluates biome-tinted resting motes across all 6 biomes with strict RM parity", () => {
    const anchor = { x: 690, y: 640 };
    const paletteSignatures = new Set<string>();

    for (const biome of ALL_BIOMES) {
      const palette = REST_MOTE_TINTS[biome];
      expect(palette.length).toBeGreaterThanOrEqual(4);
      paletteSignatures.add(palette.join(","));

      const liveA = computeRestingAmbientMotes(anchor, biome, 24, false);
      const liveB = computeRestingAmbientMotes(anchor, biome, 84, false);
      expect(liveA).toHaveLength(REST_AMBIENT_MOTE_COUNT);
      expect(liveA.length).toBeLessThanOrEqual(OVERWORLD_HEAL_BURST_POOL_SIZE);
      expect(liveA.filter((p) => p.sprite === "softGlow")).toHaveLength(1);
      expect(liveA.filter((p) => p.sprite === "sparkle")).toHaveLength(3);
      if (biome === "alpine") {
        expect(liveA.filter((p) => p.sprite === "mistWisp")).toHaveLength(2);
        expect(liveA.filter((p) => p.sprite === "heart")).toHaveLength(0);
      } else {
        expect(liveA.filter((p) => p.sprite === "heart")).toHaveLength(2);
        expect(liveA.filter((p) => p.sprite === "mistWisp")).toHaveLength(0);
      }

      // Clean perimeter framing (-22..-68) and biome palette fidelity across ticks.
      for (const sample of [liveA, liveB]) {
        for (const p of sample) {
          expect(palette).toContain(p.tint);
          expect(p.y).toBeLessThanOrEqual(anchor.y - 22);
          expect(p.y).toBeGreaterThanOrEqual(anchor.y - 68);
          expect(p.scale).toBeGreaterThan(0);
          expect(p.alpha).toBeGreaterThanOrEqual(0);
        }
      }
      expect(liveB).not.toEqual(liveA);

      // Strict Reduced-Motion parity: rotation === 0 & tick-invariant coordinates.
      const rm0 = computeRestingAmbientMotes(anchor, biome, 0, true);
      const rm48 = computeRestingAmbientMotes(anchor, biome, 48, true);
      const rm500 = computeRestingAmbientMotes(anchor, biome, 500, true);
      expect(rm0).toHaveLength(REST_AMBIENT_MOTE_COUNT);
      expect(rm48).toEqual(rm0);
      expect(rm500).toEqual(rm0);
      for (const p of rm0) {
        expect(p.rotation).toBe(0);
        expect(p.alpha).toBeGreaterThan(0.1);
        expect(p.y).toBeLessThanOrEqual(anchor.y - 22);
        expect(p.y).toBeGreaterThanOrEqual(anchor.y - 68);
      }
    }

    // All 6 WeatherBiomes have distinct resting mote tint palettes.
    expect(paletteSignatures.size).toBe(ALL_BIOMES.length);
  });

  it("formats warm human-readable rest-spot titles with zero hyphens for every REST_SPOTS entry",
    () => {
      expect(formatRestSpotName("plaza-sw-bench")).toBe("Fountain Bench");
      expect(formatRestSpotName("plaza-ne-bench")).toBe("Sunlit Plaza Bench");
      expect(formatRestSpotName("park-bench")).toBe("Meadow Park Bench");
      expect(formatRestSpotName("bay-bench")).toBe("Seaside Bench");
      expect(formatRestSpotName("lodge-rug")).toBe("Lodge Hearth Rug");
      expect(formatRestSpotName("clubhouse-beanbag")).toBe("Clubhouse Beanbag");
      expect(formatRestSpotName("sanctuary-blanket")).toBe("Sanctuary Picnic Blanket");
      expect(formatRestSpotName("hot-springs-bench")).toBe("Alpine Hot Springs");
      expect(formatRestSpotName("hot-springs-overlook")).toBe("Alpine Hot Springs");
      expect(formatRestSpotName("", "Town Plaza")).toBe("Town Plaza");
      expect(formatRestSpotName("   ")).toBe("Cozy Rest Spot");

      expect(REST_SPOTS.length).toBeGreaterThanOrEqual(30);
      for (const spot of REST_SPOTS) {
        const title = formatRestSpotName(spot.id);
        expect(title.length, `${spot.id} should produce non-empty title`).toBeGreaterThan(2);
        expect(title, `${spot.id} must have zero raw kebab hyphens`).not.toContain("-");
        expect(title, `${spot.id} must start capitalized`).toMatch(/^[A-Z]/);
      }
    });

  it("enforces zero-Pixi purity, chunk routing, ARIA/CSS a11y, lint & global <= 425-line gate",
    () => {
      const restVfxSrc = readFileSync("src/render/overworld-rest-vfx.ts", "utf8");
      expect(restVfxSrc).not.toMatch(/\bpixi\.js\b/);
      expect(restVfxSrc).not.toMatch(/\b(document|window|HTMLElement|performance|Math\.random)\b/);
      expect(routeModule("/repo/src/render/overworld-rest-vfx.ts")).toBe("render-engine");
      expect(routeModule("/repo/src/ui/rest-plaque.ts")).toBe("ui-overlays");

      const plaqueTs = readFileSync("src/ui/rest-plaque.ts", "utf8");
      expect(plaqueTs).toContain('setAttribute(plaque, "role", "status")');
      expect(plaqueTs).toContain('setAttribute(plaque, "aria-live", "polite")');
      expect(plaqueTs).toContain('setAttribute(plaque, "aria-atomic", "true")');
      expect(plaqueTs).toContain('createPortraitMedallion("fae", "happy"');
      expect(plaqueTs).toContain("preloadPortraitMedallions()");

      const plaqueCss = readFileSync("src/ui/rest-plaque.css", "utf8");
      expect(plaqueCss).not.toContain(":hover");
      expect(plaqueCss).toContain("#6b9e56");
      expect(plaqueCss).toContain(":focus-visible");
      expect(plaqueCss).toContain("@media (prefers-reduced-motion: reduce)");
      expect(plaqueCss).toContain(':root[data-reduced-motion="on"]');
      expect(plaqueCss).toContain("-webkit-touch-callout: none;");
      expect(plaqueCss).toContain(':root[data-touch="on"]');
      expect(plaqueCss).toContain("@media (max-height: 500px)");

      expect(lineCount("src/render/overworld-rest-vfx.ts")).toBeLessThan(125);
      expect(lineCount("src/render/overworld-effects.ts")).toBeLessThan(420);
      expect(lineCount("src/render/view.ts")).toBeLessThanOrEqual(423);
      expect(lineCount("src/ui/rest-plaque.ts")).toBeLessThan(125);
      expect(lineCount("src/ui/rest-plaque.css")).toBeLessThan(95);
      expect(lineCount("src/shell/vitals-flow.ts")).toBeLessThan(340);
      expect(lineCount("src/shell/tick-effects.ts")).toBeLessThan(210);

      const touched = [
        "src/render/overworld-rest-vfx.ts",
        "src/render/overworld-affection-vfx.ts",
        "src/render/overworld-effects.ts",
        "src/render/view.ts",
        "src/render/view-projections.ts",
        "src/render/view-diagnostics.ts",
        "src/dev/hook.ts",
        "src/ui/rest-plaque.ts",
        "src/shell/vitals-flow.ts",
        "src/shell/tick-effects.ts",
      ];
      for (const file of touched) {
        const raw = readFileSync(file, "utf8");
        const codeOnly = raw
          .replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, "")
          .replace(/(["'`])(?:\\.|(?!\1)[^\\\n])*\1/g, '""');
        expect(codeOnly, `${file} must have zero any / non-const as`).not.toMatch(
          /:\s*any\b|\bas\s+(?!const\b)[A-Za-z_$(\[{]/,
        );
        for (const [idx, line] of raw.split("\n").entries()) {
          expect(line.length, `${file}:${idx + 1} exceeds 100 cols`).toBeLessThanOrEqual(100);
        }
      }

      const allNonTypes = listTsFiles("src").filter((file) => file !== "src/core/types.ts");
      for (const file of allNonTypes) {
        const lines = lineCount(file);
        expect(lines, `${file} must stay <= 425 lines (got ${lines})`).toBeLessThanOrEqual(425);
      }
    });
});

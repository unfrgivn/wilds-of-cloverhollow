import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import type { PlaygroundActivity } from "../../src/core";
import { OVERWORLD_HEAL_BURST_POOL_SIZE } from "../../src/render/overworld-heal-vfx";
import {
  computePlaygroundJoyMotes,
  PLAYGROUND_VFX_TINTS,
} from "../../src/render/overworld-playground-vfx";
import { describePlaygroundActivity } from "../../src/ui/playground-plaque";
import { stripComments } from "../../tools/purity";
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

const ORIGIN = { x: 535, y: 445 };

describe(
  "Milestone 447: Cloverhollow Playground Living Joy VFX, Storybook Activity Plaque " +
    "& Smiling Fae Heal-Toast Medallion",
  () => {
    it("computes momentum-scaled joy motes across all 5 PlaygroundActivity kinds & strict RM",
      () => {
        const swingLow: PlaygroundActivity = {
          kind: "swing", propId: "swing-1", tick: 18, amplitude: 0.36, pumps: 0,
          lastPumpTick: -1, returnPoint: ORIGIN,
        };
        const swingMid: PlaygroundActivity = {
          ...swingLow, amplitude: 0.68, pumps: 2, lastPumpTick: 12,
        };
        const swingHigh: PlaygroundActivity = {
          ...swingLow, amplitude: 0.96, pumps: 4, lastPumpTick: 16,
        };
        const seesawStart: PlaygroundActivity = {
          kind: "seesaw", propId: "seesaw-1", tick: 20, faeSide: "left", partnerId: "maddie",
          partnerStart: ORIGIN, tilt: 0.2, amplitude: 0.4, bounces: 0, lastBounceTick: -1,
          autoBoarded: true, returnPoint: ORIGIN,
        };
        const seesawBounce: PlaygroundActivity = {
          ...seesawStart, amplitude: 0.9, bounces: 2, lastBounceTick: 16,
        };
        const slide: PlaygroundActivity = {
          kind: "slide", propId: "slide-1", tick: 24, duration: 60, returnPoint: ORIGIN,
        };
        const sandboxDig: PlaygroundActivity = {
          kind: "sandbox", propId: "sandbox-1", tick: 8, duration: 36,
          find: "sand-dollar", coinsAwarded: 5, awarded: false,
        };
        const sandboxWon: PlaygroundActivity = { ...sandboxDig, tick: 22, awarded: true };
        const binoculars: PlaygroundActivity = {
          kind: "binoculars", propId: "bino-1", tick: 30, sweepTicks: 180,
          vistaTarget: { x: 900, y: 300 }, vistaLabel: "Clover Meadow Vista",
        };

        // Binoculars vista remains completely serene & unobstructed.
        expect(computePlaygroundJoyMotes(ORIGIN, binoculars, 30, false)).toEqual([]);
        expect(computePlaygroundJoyMotes(ORIGIN, binoculars, 30, true)).toEqual([]);
        expect(PLAYGROUND_VFX_TINTS.binoculars.length).toBeGreaterThanOrEqual(4);

        // Momentum scales sprite count & hearts cleanly across rides & digs.
        const sLow = computePlaygroundJoyMotes(ORIGIN, swingLow, 30, false);
        const sMid = computePlaygroundJoyMotes(ORIGIN, swingMid, 30, false);
        const sHigh = computePlaygroundJoyMotes(ORIGIN, swingHigh, 30, false);
        expect(sLow).toHaveLength(5);
        expect(sLow.filter((p) => p.sprite === "heart")).toHaveLength(0);
        expect(sMid).toHaveLength(7);
        expect(sMid.filter((p) => p.sprite === "heart")).toHaveLength(2);
        expect(sHigh).toHaveLength(8);
        expect(sHigh[0]?.scale ?? 0).toBeGreaterThan(sLow[0]?.scale ?? 1);

        const sea0 = computePlaygroundJoyMotes(ORIGIN, seesawStart, 36, false);
        const sea2 = computePlaygroundJoyMotes(ORIGIN, seesawBounce, 36, false);
        expect(sea0).toHaveLength(5);
        expect(sea0.filter((p) => p.sprite === "heart")).toHaveLength(0);
        expect(sea2).toHaveLength(8);
        expect(sea2.filter((p) => p.sprite === "heart")).toHaveLength(2);

        const sl = computePlaygroundJoyMotes(ORIGIN, slide, 24, false);
        expect(sl).toHaveLength(8);
        expect(sl.filter((p) => p.sprite === "heart")).toHaveLength(2);

        const sbDig = computePlaygroundJoyMotes(ORIGIN, sandboxDig, 18, false);
        const sbWon = computePlaygroundJoyMotes(ORIGIN, sandboxWon, 18, false);
        expect(sbDig).toHaveLength(5);
        expect(sbWon).toHaveLength(7);

        // Strict Reduced-Motion parity: rotation === 0 & tick-invariant coordinates.
        for (const act of [swingHigh, seesawBounce, slide, sandboxWon]) {
          const palette = PLAYGROUND_VFX_TINTS[act.kind];
          const liveA = computePlaygroundJoyMotes(ORIGIN, act, 18, false);
          const liveB = computePlaygroundJoyMotes(ORIGIN, act, 72, false);
          expect(liveA.length).toBeGreaterThan(0);
          expect(liveA.length).toBeLessThanOrEqual(OVERWORLD_HEAL_BURST_POOL_SIZE);
          expect(liveB).not.toEqual(liveA);
          for (const p of liveA) expect(palette).toContain(p.tint);

          const rm0 = computePlaygroundJoyMotes(ORIGIN, act, 0, true);
          const rm48 = computePlaygroundJoyMotes(ORIGIN, act, 48, true);
          const rm500 = computePlaygroundJoyMotes(ORIGIN, act, 500, true);
          expect(rm48).toEqual(rm0);
          expect(rm500).toEqual(rm0);
          for (const p of rm0) {
            expect(p.rotation).toBe(0);
            expect(p.alpha).toBeGreaterThan(0.1);
            expect(palette).toContain(p.tint);
          }
        }
      });

    it("describes all 5 playground activities & Seesaw partner watercolor portraits cleanly",
      () => {
      const baseSwing = {
        kind: "swing" as const, propId: "sw", tick: 10, amplitude: 0.5,
        lastPumpTick: 4, returnPoint: ORIGIN,
      };
      expect(describePlaygroundActivity({ ...baseSwing, pumps: 0 })).toEqual({
        kind: "swing", title: "Meadow Swings", badge: "Ready to Pump!",
        hint: "Z Pump · X Hop Off", castIds: ["fae"],
      });
      expect(describePlaygroundActivity({ ...baseSwing, pumps: 1 }).badge).toBe(
        "♥ Swinging · 1 pump",
      );
      expect(describePlaygroundActivity({ ...baseSwing, pumps: 2 }).badge).toBe(
        "♥ Swinging · 2 pumps",
      );
      expect(describePlaygroundActivity({ ...baseSwing, pumps: 3 }).badge).toBe(
        "★ Soaring High! (3 pumps)",
      );

      for (const partner of ["maddie", "sue", "jordan"] as const) {
        const info = describePlaygroundActivity({
          kind: "seesaw", propId: "ss", tick: 20, faeSide: "left", partnerId: partner,
          partnerStart: ORIGIN, tilt: 0, amplitude: 0.6, bounces: 2, lastBounceTick: 14,
          autoBoarded: true, returnPoint: ORIGIN,
        });
        expect(info.title).toBe("Clover Seesaw");
        expect(info.badge).toBe("♥ Bouncing Together · 2");
        expect(info.hint).toBe("Z Bounce · X Hop Off");
        expect(info.castIds).toEqual(["fae", partner]);
      }

      const soloSeesaw = describePlaygroundActivity({
        kind: "seesaw", propId: "ss", tick: 4, faeSide: "left", partnerId: "unknown",
        partnerStart: ORIGIN, tilt: 0, amplitude: 0.4, bounces: 0, lastBounceTick: -1,
        autoBoarded: true, returnPoint: ORIGIN,
      });
      expect(soloSeesaw.badge).toBe("Up & Down!");
      expect(soloSeesaw.castIds).toEqual(["fae"]);

      expect(describePlaygroundActivity({
        kind: "slide", propId: "sl", tick: 10, duration: 60, returnPoint: ORIGIN,
      })).toEqual({
        kind: "slide", title: "Twist Slide", badge: "★ Wheee! Sliding Down!",
        hint: "Enjoy the ride!", castIds: ["fae"],
      });

      expect(describePlaygroundActivity({
        kind: "sandbox", propId: "sb", tick: 6, duration: 36,
        find: "scallop-shell", coinsAwarded: 3, awarded: false,
      }).badge).toBe("Digging for Treasure…");
      expect(describePlaygroundActivity({
        kind: "sandbox", propId: "sb", tick: 24, duration: 36,
        find: "sand-dollar", coinsAwarded: 5, awarded: true,
      }).badge).toBe("★ Found +5 Coins!");

      expect(describePlaygroundActivity({
        kind: "binoculars", propId: "bn", tick: 10, sweepTicks: 180,
        vistaTarget: ORIGIN, vistaLabel: "Bay Horizon",
      })).toEqual({
        kind: "binoculars", title: "Bay Horizon", badge: "✦ Taking in the View",
        hint: "X Step Back", castIds: ["fae"],
      });
      expect(describePlaygroundActivity({
        kind: "binoculars", propId: "bn", tick: 10, sweepTicks: 180,
        vistaTarget: ORIGIN, vistaLabel: "",
      }).title).toBe("Scenic Lookout");
    });

    it("enforces zero-Pixi purity, chunk routing, ARIA/CSS a11y, lint & global <= 415-line gate",
      () => {
        const vfxSrc = readFileSync("src/render/overworld-playground-vfx.ts", "utf8");
        expect(vfxSrc).not.toMatch(/\bpixi\.js\b/);
        expect(vfxSrc).not.toMatch(/\b(document|window|HTMLElement|performance|Math\.random)\b/);
        expect(routeModule("/repo/src/render/overworld-playground-vfx.ts")).toBe("render-engine");
        expect(routeModule("/repo/src/ui/playground-plaque.ts")).toBe("ui-overlays");

        const plaqueTs = readFileSync("src/ui/playground-plaque.ts", "utf8");
        expect(plaqueTs).toContain('setAttribute(plaque, "role", "status")');
        expect(plaqueTs).toContain('setAttribute(plaque, "aria-live", "polite")');
        expect(plaqueTs).toContain('setAttribute(plaque, "aria-atomic", "true")');
        expect(plaqueTs).toContain("createPortraitMedallionStack(");
        expect(plaqueTs).toContain("preloadPortraitMedallions()");

        const plaqueCss = readFileSync("src/ui/playground-plaque.css", "utf8");
        expect(plaqueCss).not.toContain(":hover");
        expect(plaqueCss).not.toMatch(/\bscale\s*\(/i);
        expect(plaqueCss).toContain("#6b9e56");
        expect(plaqueCss).toContain(":focus-visible");
        expect(plaqueCss).toContain("@media (prefers-reduced-motion: reduce)");
        expect(plaqueCss).toContain(':root[data-reduced-motion="on"]');
        expect(plaqueCss).toContain("-webkit-touch-callout: none;");
        expect(plaqueCss).toContain(':root[data-touch="on"]');
        expect(plaqueCss).toContain(".overworld-heal-toast-fae");

        const vitalsTs = readFileSync("src/ui/overworld-vitals.ts", "utf8");
        expect(vitalsTs).toContain('createPortraitMedallion("fae", "happy"');
        expect(vitalsTs).toContain("overworld-heal-toast-fae");
        expect(vitalsTs).toContain("overworld-heal-toast-text");
        expect(vitalsTs).toContain("preloadPortraitMedallions()");

        expect(lineCount("src/render/overworld-playground-vfx.ts")).toBeLessThan(115);
        expect(lineCount("src/render/overworld-effects.ts")).toBeLessThanOrEqual(414);
        expect(lineCount("src/render/view.ts")).toBeLessThanOrEqual(414);
        expect(lineCount("src/ui/playground-plaque.ts")).toBeLessThan(130);
        expect(lineCount("src/ui/playground-plaque.css")).toBeLessThan(95);
        expect(lineCount("src/shell/vitals-flow.ts")).toBeLessThan(340);
        expect(lineCount("src/ui/overworld-vitals.ts")).toBeLessThanOrEqual(415);

        const touched = [
          "src/render/overworld-playground-vfx.ts",
          "src/render/overworld-effects.ts",
          "src/render/view.ts",
          "src/ui/playground-plaque.ts",
          "src/shell/vitals-flow.ts",
          "src/ui/overworld-vitals.ts",
        ];
        for (const file of touched) {
          const raw = readFileSync(file, "utf8");
          const codeOnly = stripComments(raw).replace(
            /(["'`])(?:\\.|(?!\1)[^\\\n])*\1/g,
            '""',
          );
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
          expect(lines, `${file} must stay <= 415 lines (got ${lines})`).toBeLessThanOrEqual(415);
        }
      });
  },
);

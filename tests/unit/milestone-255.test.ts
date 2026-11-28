import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  effectRecipe,
  effectRecipes,
  type CompanionAudioEffect,
} from "../../src/platform/audio-effects";
import { campEffectForAction, type CampActionKind } from "../../src/shell/vitals-flow";
import { isLowOverworldLife } from "../../src/ui/overworld-vitals";
import { chunkGroups } from "../../vite.config";

function lineCount(filePath: string): number {
  return readFileSync(filePath, "utf8").trimEnd().split("\n").length;
}

function routeModule(modulePath: string): string | null {
  const ordered = [...chunkGroups].sort((a, b) => b.priority - a.priority);
  const match = ordered.find((group) => group.test.test(modulePath));
  return match?.name ?? null;
}

describe(
  "Milestone 253: Camp & Rest-Heal Foley, Low-Life Vitals Caution & core-engine Split",
  () => {
    it("defines warm zero-square camp-recover, camp-snack, and rest-heal foley recipes", () => {
      const specs: readonly {
        effect: CompanionAudioEffect;
        maxDuration: number;
        maxGain: number;
      }[] = [
        { effect: "camp-recover", maxDuration: 0.36, maxGain: 0.072 },
        { effect: "camp-snack", maxDuration: 0.26, maxGain: 0.066 },
        { effect: "rest-heal", maxDuration: 0.42, maxGain: 0.072 },
      ];

      for (const { effect, maxDuration, maxGain } of specs) {
        const recipe = effectRecipe(effect);
        expect(recipe).toBe(effectRecipes[effect]);
        expect(recipe.length, `${effect} has segments`).toBeGreaterThanOrEqual(4);
        const totalDuration = Math.max(...recipe.map((seg) => seg.offset + seg.duration));
        expect(totalDuration, `${effect} duration <= 0.45s`).toBeLessThanOrEqual(0.45);
        expect(totalDuration, `${effect} duration <= ${maxDuration}s`).toBeLessThanOrEqual(
          maxDuration + 1e-9,
        );
        for (const seg of recipe) {
          expect(seg.wave, `${effect} avoids square wave`).not.toBe("square");
          expect(seg.gain, `${effect} gain > 0`).toBeGreaterThan(0);
          expect(seg.gain, `${effect} gain <= 0.08`).toBeLessThanOrEqual(0.08);
          expect(seg.gain, `${effect} gain <= ${maxGain}`).toBeLessThanOrEqual(maxGain);
          expect(seg.attack ?? 0, `${effect} smooth attack`).toBeGreaterThanOrEqual(0.003);
        }
      }

      const recover = effectRecipe("camp-recover");
      expect(recover.flatMap((s) => (s.wave === "sine" ? [s.frequency] : []))).toEqual([
        523.25,
        659.25,
        783.99,
        1046.5,
      ]);
      expect(recover.some((s) => s.wave === "triangle")).toBe(true);

      const snack = effectRecipe("camp-snack");
      expect(snack.some((s) => s.wave === "noise" && s.lowpass === 1800)).toBe(true);
      expect(snack.flatMap((s) => (s.wave === "sine" ? [s.frequency] : []))).toEqual([
        659.25,
        880,
      ]);

      const restHeal = effectRecipe("rest-heal");
      expect(restHeal.flatMap((s) => (s.wave === "sine" ? [s.frequency] : []))).toEqual([
        523.25,
        659.25,
        783.99,
        987.77,
        1046.5,
      ]);
      expect(restHeal.some((s) => s.wave === "triangle")).toBe(true);
    });

    it("maps all 4 CampActionKind values exhaustively via campEffectForAction", () => {
      const actions: readonly CampActionKind[] = ["recover", "snack", "treat", "rest-heal"];
      const expected: Readonly<Record<CampActionKind, CompanionAudioEffect>> = {
        recover: "camp-recover",
        snack: "camp-snack",
        treat: "camp-snack",
        "rest-heal": "rest-heal",
      };

      expect(actions).toHaveLength(Object.keys(expected).length);
      for (const action of actions) {
        expect(campEffectForAction(action), `effect for ${action}`).toBe(expected[action]);
      }
    });

    it("evaluates isLowOverworldLife across edge cases cleanly", () => {
      expect(isLowOverworldLife(0, 5)).toBe(true);
      expect(isLowOverworldLife(1, 5)).toBe(true);
      expect(isLowOverworldLife(2, 5)).toBe(false);
      expect(isLowOverworldLife(5, 5)).toBe(false);
      expect(isLowOverworldLife(1, 1)).toBe(false);
      expect(isLowOverworldLife(0, 1)).toBe(false);
      expect(isLowOverworldLife(0, 0)).toBe(false);
    });

    it("styles [data-low-life='on'] with coral-rose glow and Reduced Motion guards", () => {
      const css = readFileSync("src/ui/overworld-vitals.css", "utf8");
      expect(css).toContain('.overworld-vitals[data-low-life="on"]');
      expect(css).toContain("#e87d7d");
      expect(css).toContain("@keyframes overworld-low-life-pulse");

      const mediaReduced =
        css.match(/@media\s*\(prefers-reduced-motion:\s*reduce\)\s*\{[\s\S]*?\n\}/)?.[0] ?? "";
      expect(mediaReduced).toContain(
        '.overworld-vitals[data-low-life="on"] .overworld-leaf.is-full',
      );
      expect(mediaReduced).toContain("animation: none;");

      expect(css).toContain(
        ':root[data-reduced-motion="on"] .overworld-vitals[data-low-life="on"]' +
          " .overworld-leaf.is-full",
      );
    });

    it("routes /src/core/ modules cleanly into core-engine in vite.config.ts", () => {
      const group = chunkGroups.find((item) => item.name === "core-engine");
      expect(group).toBeDefined();
      expect(group?.priority).toBe(14);
      expect(group?.includeDependenciesRecursively).toBe(false);

      expect(routeModule("/repo/src/core/sim.ts")).toBe("core-engine");
      expect(routeModule("/repo/src/core/vitals.ts")).toBe("core-engine");
      expect(routeModule("/repo/src/core/music.ts")).toBe("core-engine");
      expect(routeModule("/repo/src/main.ts")).toBeNull();
      expect(routeModule("/repo/content/qa/saves.json")).toBeNull();
    });

    it("enforces src/main.ts < 880 lines, audio-effects < 250, and every src/ui/*.ts < 600", () => {
      expect(lineCount("src/main.ts")).toBeLessThan(880);
      expect(lineCount("src/platform/audio-effects.ts")).toBeLessThan(250);

      const uiFiles = readdirSync("src/ui")
        .filter((name) => name.endsWith(".ts"))
        .sort()
        .map((name) => join("src/ui", name));
      for (const file of uiFiles) {
        const lines = lineCount(file);
        expect(lines, `${file} must stay < 600 lines (got ${lines})`).toBeLessThan(600);
      }
    });
  },
);

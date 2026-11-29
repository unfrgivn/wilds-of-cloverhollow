import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { loadContent } from "../../src/content/load";
import { createState } from "../../src/core";
import { REST_SPOTS } from "../../src/core/rest-spots-catalog";
import { computePromptScreenView } from "../../src/render/view-projections";
import {
  discoveryCardStepJump,
  type DiscoveryStepKeyEvent,
} from "../../src/ui/discovery-card";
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

const key = (
  keyName: string,
  code: string,
  mods: Partial<DiscoveryStepKeyEvent> = {},
): DiscoveryStepKeyEvent => ({ key: keyName, code, ...mods });

describe(
  "Milestone 438: Seated Touch SIT Prompt Clean Suppression & Discovery Walkthrough Polish",
  () => {
    it("suppresses floating SIT/PET touch prompt cleanly when isResting is true", () => {
      const { world } = loadContent();
      const camera = { x: 0, y: 0 };
      const plazaBench = REST_SPOTS.find((spot) => spot.id === "plaza-sw-bench");
      if (plazaBench === undefined) throw new Error("Missing plaza-sw-bench");
      const spawn = Object.keys(world.areas.plaza?.spawns ?? {})[0];
      if (spawn === undefined) throw new Error("Missing plaza spawn");

      const base = createState(world, { area: "plaza", spawn, seed: 11, party: ["maddie"] });
      const atBench = {
        ...base,
        player: { x: plazaBench.x, y: plazaBench.y },
        facing: "down" as const,
        // Place Maddie behind Fae so the bench takes priority while standing.
        party: base.party.map((member) =>
          member.id === "maddie"
            ? { ...member, x: plazaBench.x, y: plazaBench.y - 30 }
            : member,
        ),
      };

      // Omitted / false isResting in touch mode shows SIT cleanly.
      const omitted = computePromptScreenView(world, atBench, camera, 1280, 720, 874, 402, true);
      expect(omitted.visible).toBe(true);
      expect(omitted.label).toBe("SIT");

      const standing = computePromptScreenView(
        world, atBench, camera, 1280, 720, 874, 402, true, false,
      );
      expect(standing.visible).toBe(true);
      expect(standing.label).toBe("SIT");

      // Seated on touch suppresses both SIT and adjacent companion PET cleanly.
      const seated = computePromptScreenView(
        world, atBench, camera, 1280, 720, 874, 402, true, true,
      );
      expect(seated.visible).toBe(false);
      expect(seated.label).toBe("");

      // Even if a companion stands directly in front while seated, PET is suppressed too.
      const seatedWithMaddie = {
        ...atBench,
        party: atBench.party.map((member) =>
          member.id === "maddie"
            ? { ...member, x: plazaBench.x, y: plazaBench.y + 24 }
            : member,
        ),
      };
      expect(
        computePromptScreenView(world, seatedWithMaddie, camera, 1280, 720, 874, 402, true, true)
          .visible,
      ).toBe(false);

      // Desktop remains hidden both standing and seated.
      expect(
        computePromptScreenView(world, atBench, camera, 1280, 720, 1280, 720, false, false).visible,
      ).toBe(false);
      expect(
        computePromptScreenView(world, atBench, camera, 1280, 720, 1280, 720, false, true).visible,
      ).toBe(false);
    });

    it("resolves discoveryCardStepJump across Digit1-3, [/], Home/End, Tablist wrap & guards",
      () => {
        const s0 = { index: 0, total: 3 };
        const s1 = { index: 1, total: 3 };
        const s2 = { index: 2, total: 3 };

        // Direct Digit1..Digit3 jumps + out-of-range rejection.
        expect(discoveryCardStepJump(key("1", "Digit1"), s2, false)).toBe(0);
        expect(discoveryCardStepJump(key("2", "Digit2"), s0, false)).toBe(1);
        expect(discoveryCardStepJump(key("3", "Digit3"), s0, false)).toBe(2);
        expect(discoveryCardStepJump(key("4", "Digit4"), s0, false)).toBeNull();

        // Bracket stepping clamped cleanly to [0, total - 1].
        expect(discoveryCardStepJump(key("]", "BracketRight"), s0, false)).toBe(1);
        expect(discoveryCardStepJump(key("]", "BracketRight"), s2, false)).toBe(2);
        expect(discoveryCardStepJump(key("[", "BracketLeft"), s2, false)).toBe(1);
        expect(discoveryCardStepJump(key("[", "BracketLeft"), s0, false)).toBe(0);

        // Home / End instant first/last jump.
        expect(discoveryCardStepJump(key("Home", "Home"), s2, false)).toBe(0);
        expect(discoveryCardStepJump(key("End", "End"), s0, false)).toBe(2);

        // W3C ARIA 1.2 Tablist wrap arrows only when inTablist === true.
        expect(discoveryCardStepJump(key("ArrowLeft", "ArrowLeft"), s0, true)).toBe(2);
        expect(discoveryCardStepJump(key("ArrowRight", "ArrowRight"), s2, true)).toBe(0);
        expect(discoveryCardStepJump(key("ArrowRight", "ArrowRight"), s0, true)).toBe(1);
        expect(discoveryCardStepJump(key("ArrowLeft", "ArrowLeft"), s2, true)).toBe(1);
        expect(discoveryCardStepJump(key("ArrowLeft", "ArrowLeft"), s0, false)).toBeNull();
        expect(discoveryCardStepJump(key("ArrowRight", "ArrowRight"), s2, false)).toBeNull();

        // Repeat, OS-modified chords, Shift-modified chords, and single-page cards return null.
        expect(discoveryCardStepJump(key("3", "Digit3", { repeat: true }), s0, false)).toBeNull();
        expect(discoveryCardStepJump(key("1", "Digit1", { ctrlKey: true }), s2, false)).toBeNull();
        expect(discoveryCardStepJump(key("]", "BracketRight", { metaKey: true }), s0, false))
          .toBeNull();
        expect(discoveryCardStepJump(key("Home", "Home", { altKey: true }), s2, false)).toBeNull();
        expect(discoveryCardStepJump(key("End", "End", { shiftKey: true }), s0, false)).toBeNull();
        expect(discoveryCardStepJump(key("1", "Digit1"), null, false)).toBeNull();
        expect(discoveryCardStepJump(key("End", "End"), { index: 0, total: 1 }, true)).toBeNull();
      },
    );

    it("enforces ARIA 1.2, CSS a11y, zero-cycle chunk routing, TS hygiene & <= 425-line gate",
      () => {
        expect(routeModule("/repo/src/ui/discovery-card.ts")).toBe("ui-overlays");
        expect(routeModule("/repo/src/render/view-projections.ts")).toBe("render-engine");
        expect(routeModule("/repo/src/render/view.ts")).toBe("render-engine");

        const cardTs = readFileSync("src/ui/discovery-card.ts", "utf8");
        expect(cardTs).toContain('import "./discovery-card-polish.css";');
        expect(cardTs).toContain('from "./journal-nav"');
        expect(cardTs).not.toMatch(/from\s+["']\.\.\/(shell|render)\//);
        expect(cardTs).toContain('stepProgress.setAttribute("role", "progressbar")');
        expect(cardTs).toContain('stepProgress.setAttribute("aria-valuemin", "1")');
        expect(cardTs).toContain('setAttribute(stepProgress, "aria-valuemax"');
        expect(cardTs).toContain('setAttribute(stepProgress, "aria-valuenow"');
        expect(cardTs).toContain('setAttribute(stepProgress, "aria-label"');
        expect(cardTs).toContain('stepDots.setAttribute("role", "tablist")');
        expect(cardTs).toContain('dot.setAttribute("role", "tab")');

        const artTs = readFileSync("src/ui/discovery-card-art.ts", "utf8");
        expect(artTs).not.toMatch(/from\s+["']\.\/discovery-card["']/);

        const projTs = readFileSync("src/render/view-projections.ts", "utf8");
        expect(projTs).not.toMatch(/from\s+["']\.\/view["']/);

        const polishCss = readFileSync("src/ui/discovery-card-polish.css", "utf8");
        expect(lineCount("src/ui/discovery-card-polish.css")).toBeLessThan(65);
        expect(polishCss).not.toContain(":hover");
        expect(polishCss).toContain("#6b9e56");
        expect(polishCss).toContain(":focus-visible");
        expect(polishCss).toContain("-webkit-touch-callout: none;");
        expect(polishCss).toContain("@media (prefers-reduced-motion: reduce)");
        expect(polishCss).toContain(':root[data-reduced-motion="on"]');

        expect(lineCount("src/ui/discovery-card.ts")).toBeLessThan(310);
        expect(lineCount("src/render/view-projections.ts")).toBeLessThanOrEqual(290);
        expect(lineCount("src/render/view.ts")).toBeLessThanOrEqual(422);

        for (const file of [
          "src/render/view-projections.ts",
          "src/render/view.ts",
          "src/ui/discovery-card.ts",
        ]) {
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
      },
    );
  },
);

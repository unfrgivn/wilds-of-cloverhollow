import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import * as vfxTextures from "../../src/render/vfx-textures";
import * as vfxTexturesShapes from "../../src/render/vfx-textures-shapes";
import * as inputGamepad from "../../src/shell/input-gamepad";
import * as inputShortcuts from "../../src/shell/input-shortcuts";
import type {
  GamepadShortcutsDeps,
  GamepadShortcutsOptions,
  ShortcutDecorControl,
  ShortcutEncoreControl,
  ShortcutGamepadSource,
  ShortcutJournalControl,
} from "../../src/shell/input-shortcuts";
import { isModalDismissKey } from "../../src/ui/journal-nav";
import { isTreasuresDismissKey } from "../../src/ui/journal-treasures-card";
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

const ALL_13_JOURNAL_MODALS = [
  "src/ui/journal-chronicle.ts",
  "src/ui/journal-bestiary.ts",
  "src/ui/journal-cast.ts",
  "src/ui/journal-jukebox.ts",
  "src/ui/journal-skill-book.ts",
  "src/ui/journal-badges.ts",
  "src/ui/journal-postcards.ts",
  "src/ui/journal-weather.ts",
  "src/ui/journal-encore.ts",
  "src/ui/journal-ribbons.ts",
  "src/ui/journal-hearts.ts",
  "src/ui/journal-arcade.ts",
  "src/ui/journal-gems-ledger.ts",
] as const;

describe(
  "Milestone 379: Universal Journal Modal Backspace/OS-Modifier Safety & Headroom Splits (E19CU)",
  () => {
    it("recognizes Escape and unmodified Backspace/X/B while rejecting OS-modified combos", () => {
      // Unmodified dismiss keys succeed.
      expect(isModalDismissKey({ code: "Escape", key: "Escape" })).toBe(true);
      expect(isModalDismissKey({ code: "Escape", key: "Escape", ctrlKey: true })).toBe(true);
      expect(isModalDismissKey({ code: "Backspace", key: "Backspace" })).toBe(true);
      expect(isModalDismissKey({ code: "", key: "Backspace" })).toBe(true);
      expect(isModalDismissKey({ code: "Backspace", key: "" })).toBe(true);
      expect(isModalDismissKey({ code: "KeyX", key: "x" })).toBe(true);
      expect(isModalDismissKey({ code: "KeyX", key: "X" })).toBe(true);
      expect(isModalDismissKey({ code: "KeyB", key: "b" })).toBe(true);
      expect(isModalDismissKey({ code: "KeyB", key: "B" })).toBe(true);

      // OS-modified combos and non-dismiss keys are rejected.
      expect(isModalDismissKey({ code: "KeyB", key: "b", metaKey: true })).toBe(false);
      expect(isModalDismissKey({ code: "KeyX", key: "x", ctrlKey: true })).toBe(false);
      expect(isModalDismissKey({ code: "Backspace", key: "Backspace", altKey: true })).toBe(false);
      expect(isModalDismissKey({ code: "Backspace", key: "Backspace", ctrlKey: true })).toBe(false);
      expect(isModalDismissKey({ code: "Backspace", key: "Backspace", metaKey: true })).toBe(false);
      expect(isModalDismissKey({ code: "Enter", key: "Enter" })).toBe(false);
      expect(isModalDismissKey({ code: "Space", key: " " })).toBe(false);

      // Field Treasures Hub dismiss helper also honors unmodified Backspace & OS-modifier safety.
      expect(
        isTreasuresDismissKey({ key: "Backspace", ctrlKey: false, metaKey: false, altKey: false }),
      ).toBe(true);
      expect(
        isTreasuresDismissKey({ key: "Backspace", ctrlKey: false, metaKey: true, altKey: false }),
      ).toBe(false);
      expect(
        isTreasuresDismissKey({ key: "b", ctrlKey: true, metaKey: false, altKey: false }),
      ).toBe(false);

      // Platform Keyboard sampler never turns OS-modified chords (Ctrl+X, Cmd+R) into game edges.
      const keyboardSrc = readFileSync("src/platform/keyboard.ts", "utf8");
      expect(keyboardSrc).toContain(
        'if ((event.ctrlKey || event.metaKey || event.altKey) && event.code !== "Escape") return;',
      );
    });

    it("audits 100% of all 13 Journal modals for Backspace back-nav and OS-modifier safety", () => {
      expect(ALL_13_JOURNAL_MODALS).toHaveLength(13);

      for (const file of ALL_13_JOURNAL_MODALS) {
        const src = readFileSync(file, "utf8");
        const usesSharedDismiss = src.includes("isModalDismissKey(event)");
        const usesExplicitBackspace =
          src.includes('"Backspace"') &&
          src.includes("!event.ctrlKey && !event.metaKey && !event.altKey");

        expect(
          usesSharedDismiss || usesExplicitBackspace,
          `${file} must handle Backspace with OS-modifier safety`,
        ).toBe(true);

        // No bare unguarded Escape/X/B array check may survive in any Journal modal.
        expect(
          src,
          `${file} must not dismiss on unguarded ["Escape", "x", "X", "b", "B"]`,
        ).not.toContain('["Escape", "x", "X", "b", "B"]');
      }

      // Nested sub-views keep their distinct Backspace semantics while grid view closes cleanly.
      const postcardsSrc = readFileSync("src/ui/journal-postcards.ts", "utf8");
      expect(postcardsSrc).toContain(
        'if (noMod && key === "Backspace") { stop(); backToGrid(); return true; }',
      );
      expect(postcardsSrc).toContain(
        'if (noMod && key === "Backspace") { stop(); close(); return true; }',
      );

      const heartsSrc = readFileSync("src/ui/journal-hearts.ts", "utf8");
      expect(heartsSrc).toContain(
        'if (isDismiss || (key === "Backspace" && noMod)) ' +
          "{ stop(); closeSpotlight(); return true; }",
      );
      expect(heartsSrc).toContain(
        'if (isDismiss || (key === "Backspace" && noMod)) { stop(); close(); return true; }',
      );
    });

    it("re-exports input-gamepad & vfx-textures-shapes === identically with zero cycles", () => {
      expect(inputShortcuts.createGamepadShortcutsPoller).toBe(
        inputGamepad.createGamepadShortcutsPoller,
      );

      const gamepadSrc = readFileSync("src/shell/input-gamepad.ts", "utf8");
      expect(gamepadSrc).not.toMatch(/from\s+["']\.\/input-shortcuts["']/);

      expect(vfxTextures.STAR_GEM_CHARM_SPEC).toBe(vfxTexturesShapes.STAR_GEM_CHARM_SPEC);
      expect(vfxTextures.makeCanvas).toBe(vfxTexturesShapes.makeCanvas);
      expect(vfxTextures.toTexture).toBe(vfxTexturesShapes.toTexture);
      expect(vfxTextures.buildContactShadow).toBe(vfxTexturesShapes.buildContactShadow);
      expect(vfxTextures.buildSoftGlow).toBe(vfxTexturesShapes.buildSoftGlow);
      expect(vfxTextures.buildSparkle).toBe(vfxTexturesShapes.buildSparkle);
      expect(vfxTextures.buildStarGemCharm).toBe(vfxTexturesShapes.buildStarGemCharm);
      expect(vfxTextures.buildPetal).toBe(vfxTexturesShapes.buildPetal);
      expect(vfxTextures.buildWaterGlint).toBe(vfxTexturesShapes.buildWaterGlint);
      expect(vfxTextures.buildMistWisp).toBe(vfxTexturesShapes.buildMistWisp);

      const shapesSrc = readFileSync("src/render/vfx-textures-shapes.ts", "utf8");
      expect(shapesSrc).not.toMatch(/from\s+["']\.\/vfx-textures["']/);
      expect(routeModule("/repo/src/render/vfx-textures-shapes.ts")).toBe("render-engine");
      expect(routeModule("/repo/src/render/vfx-textures.ts")).toBe("render-engine");

      // Compile-time checks on re-exported shortcut types.
      const typesCheck: {
        deps: GamepadShortcutsDeps | null;
        opts: GamepadShortcutsOptions | null;
        journal: ShortcutJournalControl | null;
        pad: ShortcutGamepadSource | null;
        encore: ShortcutEncoreControl | null;
        decor: ShortcutDecorControl | null;
      } = { deps: null, opts: null, journal: null, pad: null, encore: null, decor: null };
      expect(typesCheck.deps).toBeNull();
    });

    it("enforces strict line budgets, <= 100-col lint, zero casts, & global <= 500 gate", () => {
      expect(lineCount("src/shell/input-shortcuts.ts")).toBeLessThan(370);
      expect(lineCount("src/shell/input-gamepad.ts")).toBeLessThan(190);
      expect(lineCount("src/render/vfx-textures.ts")).toBeLessThan(290);
      expect(lineCount("src/render/vfx-textures-shapes.ts")).toBeLessThan(235);
      expect(lineCount("src/ui/journal-treasures-card.ts")).toBeLessThan(270);
      expect(lineCount("src/ui/journal-chronicle.ts")).toBeLessThan(340);
      expect(lineCount("src/ui/journal-jukebox.ts")).toBeLessThan(360);
      expect(lineCount("src/ui/journal-weather.ts")).toBeLessThan(260);
      expect(lineCount("src/ui/journal-encore.ts")).toBeLessThan(265);
      expect(lineCount("src/ui/journal-hearts.ts")).toBeLessThan(260);
      expect(lineCount("src/ui/journal-bestiary.ts")).toBeLessThan(360);
      expect(lineCount("src/ui/journal-badges.ts")).toBeLessThan(370);
      expect(lineCount("src/ui/journal-postcards.ts")).toBeLessThan(345);

      const touched = [
        "src/shell/input-shortcuts.ts",
        "src/shell/input-gamepad.ts",
        "src/render/vfx-textures.ts",
        "src/render/vfx-textures-shapes.ts",
        "src/ui/journal-nav.ts",
        "src/ui/journal-treasures-card.ts",
        ...ALL_13_JOURNAL_MODALS,
      ];
      for (const file of touched) {
        const src = readFileSync(file, "utf8");
        const codeOnly = src
          .replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, "")
          .replace(/(["'`])(?:\\.|(?!\1)[^\\\n])*\1/g, '""');
        expect(codeOnly, `${file} must have zero any / non-const as casts`).not.toMatch(
          /:\s*any\b|\bas\s+(?!const\b)[A-Za-z_$(\[{]/,
        );
        for (const [idx, line] of src.split("\n").entries()) {
          expect(line.length, `${file}:${idx + 1} exceeds 100 cols`).toBeLessThanOrEqual(100);
        }
      }

      for (const file of listTsFiles("src/ui")) {
        const lines = lineCount(file);
        expect(lines, `${file} must stay <= 485 lines (got ${lines})`).toBeLessThanOrEqual(485);
      }

      for (const file of listTsFiles("src").filter((f) => f !== "src/core/types.ts")) {
        const lines = lineCount(file);
        expect(lines, `${file} must stay <= 500 lines (got ${lines})`).toBeLessThanOrEqual(500);
      }
    });
  },
);

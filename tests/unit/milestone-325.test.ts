import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import * as wayfinder from "../../src/core/wayfinder";
import * as wayfinderGraph from "../../src/core/wayfinder-graph";
import * as saveSlots from "../../src/shell/save-slots";
import * as saveSlotsSummary from "../../src/shell/save-slots-summary";
import type { CreditsOverlay } from "../../src/ui/credits";
import { chunkGroups } from "../../vite.config";

function lineCount(filePath: string): number {
  return readFileSync(filePath, "utf8").trimEnd().split("\n").length;
}

function routeModule(modulePath: string): string | null {
  const ordered = [...chunkGroups].sort((a, b) => b.priority - a.priority);
  return ordered.find((group) => group.test.test(modulePath))?.name ?? null;
}

describe(
  "Milestone 325: Credits Frame Foley/Live Announcement + save-slots-summary & wayfinder-graph",
  () => {
    it("mounts polite atomic .credits-frame-live & wires onFrameStep -> paper-flip foley", () => {
      const creditsTs = readFileSync("src/ui/credits.ts", "utf8");
      const creditsCss = readFileSync("src/ui/credits.css", "utf8");
      const bindingsTs = readFileSync("src/shell/shell-bindings.ts", "utf8");

      // CreditsOverlay type exposes onFrameStep callback.
      const verifyOverlay = (overlay: CreditsOverlay): void => {
        overlay.onFrameStep(() => undefined);
      };
      expect(typeof verifyOverlay).toBe("function");

      // Visually hidden status live region with polite atomic ARIA 1.2 semantics.
      expect(creditsTs).toContain('const frameLive = element("div", "credits-frame-live");');
      expect(creditsTs).toContain('frameLive.setAttribute("role", "status");');
      expect(creditsTs).toContain('frameLive.setAttribute("aria-live", "polite");');
      expect(creditsTs).toContain('frameLive.setAttribute("aria-atomic", "true");');
      expect(creditsTs).toContain(
        "if (announce) frameLive.textContent = " +
          "`Postcard frame: ${postcardFrameSpec(frame).label}`;",
      );
      expect(creditsTs).toContain(
        "subscribePostcardFrame((frame) => syncPostcardFrame(frame, !screen.hidden));",
      );
      expect(creditsTs).toContain('frameLive.textContent = "";');
      expect(creditsTs).toContain("frameStepHandler();");
      expect(creditsTs).toContain("onFrameStep: (callback) => { frameStepHandler = callback; },");

      // Offscreen visually-hidden CSS rule with zero layout or visual pixel impact.
      expect(creditsCss).toContain(".credits-frame-live");
      expect(creditsCss).toContain("clip-path: inset(50%);");
      expect(creditsCss).toContain("pointer-events: none;");

      // Shell bindings wires onFrameStep -> paper-flip foley + light haptic.
      expect(bindingsTs).toContain("onFrameStep?: (handler: () => void) => void;");
      expect(bindingsTs).toContain("ui.credits.onFrameStep?.(() => {");
      expect(bindingsTs).toContain('sound.playEffect("paper-flip");');
    });

    it("extracts zero-cycle save-slots-summary.ts with === re-exports & strict budgets", () => {
      const summarySrc = readFileSync("src/shell/save-slots-summary.ts", "utf8");
      expect(summarySrc).not.toMatch(/from\s+["']\.\/save-slots["']/);
      expect(summarySrc).not.toMatch(/from\s+["']\.\/save-storage["']/);

      expect(saveSlots.SLOT_INDICES).toBe(saveSlotsSummary.SLOT_INDICES);
      expect(saveSlots.LEGACY_SAVE_KEY).toBe(saveSlotsSummary.LEGACY_SAVE_KEY);
      expect(saveSlots.ACTIVE_SLOT_KEY).toBe(saveSlotsSummary.ACTIVE_SLOT_KEY);
      expect(saveSlots.SLOT_META_KEY).toBe(saveSlotsSummary.SLOT_META_KEY);
      expect(saveSlots.slotStorageKey).toBe(saveSlotsSummary.slotStorageKey);
      expect(saveSlots.isSlotIndex).toBe(saveSlotsSummary.isSlotIndex);
      expect(saveSlots.parseSlotIndex).toBe(saveSlotsSummary.parseSlotIndex);
      expect(saveSlots.SLOT_THEMES).toBe(saveSlotsSummary.SLOT_THEMES);
      expect(saveSlots.landAccentColor).toBe(saveSlotsSummary.landAccentColor);
      expect(saveSlots.formatSavedTimestamp).toBe(saveSlotsSummary.formatSavedTimestamp);
      expect(saveSlots.partyIdsForSlot).toBe(saveSlotsSummary.partyIdsForSlot);
      expect(saveSlots.summarizeSlot).toBe(saveSlotsSummary.summarizeSlot);
      expect(saveSlots.rawDigest).toBe(saveSlotsSummary.rawDigest);

      expect(lineCount("src/shell/save-slots.ts")).toBeLessThan(430);
      expect(lineCount("src/shell/save-slots-summary.ts")).toBeLessThan(290);
    });

    it("extracts pure zero-cycle wayfinder-graph.ts with === re-exports & strict budgets", () => {
      const graphSrc = readFileSync("src/core/wayfinder-graph.ts", "utf8");
      expect(graphSrc).not.toMatch(/from\s+["']\.\/wayfinder["']/);
      expect(routeModule("/repo/src/core/wayfinder-graph.ts")).toBe("core-engine");

      expect(wayfinder.STAR_GEM_ANCHORS).toBe(wayfinderGraph.STAR_GEM_ANCHORS);
      expect(wayfinder.polygonCentroid).toBe(wayfinderGraph.polygonCentroid);
      expect(wayfinder.npcPoint).toBe(wayfinderGraph.npcPoint);
      expect(wayfinder.interactablePoint).toBe(wayfinderGraph.interactablePoint);
      expect(wayfinder.critterPoint).toBe(wayfinderGraph.critterPoint);
      expect(wayfinder.glowPoint).toBe(wayfinderGraph.glowPoint);
      expect(wayfinder.lookupAnchor).toBe(wayfinderGraph.lookupAnchor);
      expect(wayfinder.resolveAreaPoint).toBe(wayfinderGraph.resolveAreaPoint);
      expect(wayfinder.areaLabel).toBe(wayfinderGraph.areaLabel);
      expect(wayfinder.areaWayfinderEdges).toBe(wayfinderGraph.areaWayfinderEdges);
      expect(wayfinder.findAreaRoute).toBe(wayfinderGraph.findAreaRoute);

      expect(lineCount("src/core/wayfinder.ts")).toBeLessThan(450);
      expect(lineCount("src/core/wayfinder-graph.ts")).toBeLessThan(275);
      expect(lineCount("src/ui/credits.ts")).toBeLessThan(360);

      for (const file of [
        "src/ui/credits.ts",
        "src/shell/shell-bindings.ts",
        "src/shell/save-slots.ts",
        "src/shell/save-slots-summary.ts",
        "src/core/wayfinder.ts",
        "src/core/wayfinder-graph.ts",
      ]) {
        const lines = readFileSync(file, "utf8").split("\n");
        for (const [idx, line] of lines.entries()) {
          expect(line.length, `${file}:${idx + 1} exceeds 100 cols`).toBeLessThanOrEqual(100);
        }
      }
    });
  },
);

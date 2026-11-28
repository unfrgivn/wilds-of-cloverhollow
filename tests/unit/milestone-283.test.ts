import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { loadContent } from "../../src/content/load";
import { createState, type SoundCue } from "../../src/core";
import type { CompanionAudioEffect } from "../../src/platform/audio";
import {
  createDiscoveryController,
  type DiscoveryId,
} from "../../src/shell/discoveries";
import type { DiscoveryCardOverlay, DiscoveryCardView } from "../../src/ui/discovery-card";
import * as JournalBadges from "../../src/ui/journal-badges";
import * as JournalBadgesCard from "../../src/ui/journal-badges-card";
import { chunkGroups } from "../../vite.config";

function lineCount(filePath: string): number {
  return readFileSync(filePath, "utf8").trimEnd().split("\n").length;
}

function listTsFiles(dir: string): string[] {
  return readdirSync(dir)
    .filter((name) => name.endsWith(".ts"))
    .sort()
    .map((name) => join(dir, name));
}

function routeModule(modulePath: string): string | null {
  const ordered = [...chunkGroups].sort((a, b) => b.priority - a.priority);
  return ordered.find((group) => group.test.test(modulePath))?.name ?? null;
}

describe("Milestone 283: Touch Wayfinder Hygiene, Discovery Foley/ARIA & <575-Line UI Gate", () => {
  it("hides .hud-wayfinder-touch under touch vista/discovery/playground & .maddie-hint", () => {
    const hudHintsCss = readFileSync("src/ui/hud-hints.css", "utf8");
    const touchShowSelector = ':root[data-touch="on"] .hud-wayfinder-touch:not([hidden])';
    const touchShowIdx = hudHintsCss.indexOf(touchShowSelector);
    expect(touchShowIdx, "touch show rule must exist").toBeGreaterThan(-1);

    // Base suppression rule includes data-playground="open".
    expect(hudHintsCss).toContain(':root[data-playground="open"] .hud-wayfinder-touch');

    // Touch-specific suppression block comes AFTER the touch show rule to win specificity.
    const afterShow = hudHintsCss.slice(touchShowIdx + touchShowSelector.length);
    const touchHideMatch = afterShow.match(
      /:root\[data-touch="on"\]\[data-photo="on"\][^{]*\{[^}]*display:\s*none;/s,
    );
    expect(touchHideMatch, "touch wayfinder suppression block must exist after show rule")
      .not.toBeNull();
    const touchHideBlock = touchHideMatch?.[0] ?? "";
    expect(touchHideBlock).toContain(
      ':root[data-touch="on"][data-vista="open"] .hud-wayfinder-touch',
    );
    expect(touchHideBlock).toContain(
      ':root[data-touch="on"][data-discovery="open"] .hud-wayfinder-touch',
    );
    expect(touchHideBlock).toContain(
      ':root[data-touch="on"][data-playground="open"] .hud-wayfinder-touch',
    );

    // Maddie hint bubble defensively hides under playground rides and Area Arrival Banners.
    const maddieCss = readFileSync("src/ui/maddie-hint.css", "utf8");
    const maddieHideMatch = maddieCss.match(
      /\.maddie-hint\[hidden\][^{]*\{[^}]*display:\s*none;/s,
    );
    expect(maddieHideMatch, "maddie-hint suppression block must exist").not.toBeNull();
    const maddieHideBlock = maddieHideMatch?.[0] ?? "";
    expect(maddieHideBlock).toContain(':root[data-playground="open"] .maddie-hint');
    expect(maddieHideBlock).toContain(':root[data-banner="open"] .maddie-hint');
  });

  it("plays page-turn foley + light haptic on 3-step tool flips and sets aria-atomic", () => {
    const { world, fixtures } = loadContent();
    const newGame = fixtures["new-game"];
    if (newGame === undefined) throw new Error("Missing new-game fixture");

    const toolVars: readonly [DiscoveryId, string][] = [
      ["lantern", "has_lantern"],
      ["lasso", "has_lasso"],
      ["flute", "has_flute"],
    ];

    for (const [discoveryId, storyVar] of toolVars) {
      let open = false;
      let view: DiscoveryCardView | null = null;
      const latestView = (): DiscoveryCardView | null => view;
      const cues: SoundCue[] = [];
      const effects: CompanionAudioEffect[] = [];
      let haptics = 0;
      const store = new Map<string, string>();
      const card: DiscoveryCardOverlay = {
        isOpen: () => open,
        open: (next) => {
          open = true;
          view = next;
        },
        render: (next) => {
          if (next === null || !next.open) open = false;
          else view = next;
        },
        close: () => {
          open = false;
        },
        onDismiss: () => undefined,
      };
      const controller = createDiscoveryController({
        world,
        card,
        initialState: createState(world, newGame),
        playCue: (cue) => cues.push(cue),
        playEffect: (effect) => effects.push(effect),
        lightHaptic: () => { haptics += 1; },
        swallow: () => undefined,
        clearTaps: () => undefined,
        invalidate: () => undefined,
        preferenceAdapter: {
          get: async (k) => store.get(k) ?? null,
          set: async (k, v) => { store.set(k, v); },
        },
        autoBindKeyboard: false,
      });

      const unlocked = createState(world, {
        ...newGame,
        variables: { [storyVar]: true },
      });
      controller.observe(unlocked, true);
      controller.syncPresentation({
        canShow: true,
        inputMode: "keyboard",
        touchActive: false,
        tick: 42,
      });

      expect(controller.activeId()).toBe(discoveryId);
      expect(haptics).toBe(1);
      expect(effects).toEqual([]);

      // Step 1/3 -> 2/3 triggers page-turn foley + light haptic.
      expect(controller.nextStep()).toBe(true);
      expect(latestView()?.step?.counter).toBe("2 / 3");
      expect(cues).toContain("choice-move");
      expect(effects).toEqual(["page-turn"]);
      expect(haptics).toBe(2);

      // Step 2/3 -> 3/3 and back 3/3 -> 2/3 also emit page-turn + light haptic.
      expect(controller.nextStep()).toBe(true);
      expect(controller.prevStep()).toBe(true);
      expect(effects).toEqual(["page-turn", "page-turn", "page-turn"]);
      expect(haptics).toBe(4);

      // Same-step selection is a no-op with zero extra foley or haptic.
      expect(controller.selectStep(1)).toBe(false);
      expect(effects).toHaveLength(3);
      expect(haptics).toBe(4);
    }

    const discoveryCardSrc = readFileSync("src/ui/discovery-card.ts", "utf8");
    expect(discoveryCardSrc).toContain('stepCounter.setAttribute("aria-live", "polite")');
    expect(discoveryCardSrc).toContain('stepCounter.setAttribute("aria-atomic", "true")');
  });

  it("splits journal-badges-card cleanly and enforces global < 575-line src/ui/ gate", () => {
    expect(JournalBadges.pinEmblemMarkup).toBe(JournalBadgesCard.pinEmblemMarkup);
    expect(routeModule("/repo/src/ui/journal-badges-card.ts")).toBe("ui-journal-modals");

    const cardSrc = readFileSync("src/ui/journal-badges-card.ts", "utf8");
    expect(cardSrc).not.toMatch(/from\s+["']\.\/journal-badges["']/);
    expect(JournalBadgesCard.pinEmblemMarkup().toLowerCase()).not.toContain("<text");

    expect(lineCount("src/ui/journal-badges.ts")).toBeLessThan(370);
    expect(lineCount("src/ui/journal-badges-card.ts")).toBeLessThan(240);

    const uiFiles = listTsFiles("src/ui");
    expect(uiFiles.length).toBeGreaterThan(35);
    for (const file of uiFiles) {
      const lines = lineCount(file);
      expect(lines, `${file} must be strictly < 575 lines (got ${lines})`).toBeLessThan(575);
    }
  });
});

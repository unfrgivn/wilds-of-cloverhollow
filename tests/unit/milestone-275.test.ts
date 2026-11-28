import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { loadContent } from "../../src/content/load";
import { createState, type SoundCue } from "../../src/core";
import type { CompanionAudioEffect } from "../../src/platform/audio";
import { createDiscoveryController } from "../../src/shell/discoveries";
import { formatDocumentTitle } from "../../src/shell/document-title";
import type { DiscoveryCardOverlay, DiscoveryCardView } from "../../src/ui/discovery-card";

const { world, fixtures } = loadContent();
const newGameFixture = fixtures["new-game"];
if (newGameFixture === undefined) throw new Error("Missing new-game fixture");

function lineCount(filePath: string): number {
  return readFileSync(filePath, "utf8").trimEnd().split("\n").length;
}

function createCardRecorder(): {
  card: DiscoveryCardOverlay;
  openedViews: DiscoveryCardView[];
  closeCount: () => number;
} {
  let open = false;
  let closes = 0;
  let dismissCb: () => void = () => undefined;
  const openedViews: DiscoveryCardView[] = [];
  const card: DiscoveryCardOverlay = {
    isOpen: () => open,
    open: (view) => {
      open = true;
      openedViews.push(view);
    },
    render: (view) => {
      if (view === null || !view.open) open = false;
    },
    close: () => {
      if (!open) return;
      open = false;
      closes += 1;
    },
    onDismiss: (cb) => {
      dismissCb = cb;
    },
  };
  // Keep reference live in case tests trigger UI-side dismissal later.
  void dismissCb;
  return { card, openedViews, closeCount: () => closes };
}

function createMemoryPrefs(): {
  get: (key: string) => Promise<string | null>;
  set: (key: string, value: string) => Promise<void>;
  remove: (key: string) => Promise<void>;
} {
  const store = new Map<string, string>();
  return {
    get: async (key) => store.get(key) ?? null,
    set: async (key, value) => { store.set(key, value); },
    remove: async (key) => { store.delete(key); },
  };
}

describe("Milestone 275: Discovery Card Title, Dismiss Foley/ARIA & entity-npcs.ts Split", () => {
  it("formats celebratory New Discovery tab titles and preserves area/priority titles", () => {
    const plaza = createState(world, { area: "plaza", spawn: "front-door", seed: 1 });
    const baseFlags = { titleOpen: false, creditsOpen: false };

    expect(
      formatDocumentTitle(world, plaza, { ...baseFlags, discoveryTitle: "Blacklight Lantern" }),
    ).toBe("New Discovery: Blacklight Lantern · Wilds of Cloverhollow");

    expect(formatDocumentTitle(world, plaza, { ...baseFlags, discoveryTitle: null })).toBe(
      "Town plaza · Wilds of Cloverhollow",
    );
    expect(formatDocumentTitle(world, plaza, { ...baseFlags, discoveryTitle: undefined })).toBe(
      "Town plaza · Wilds of Cloverhollow",
    );
    expect(formatDocumentTitle(world, plaza, { ...baseFlags, discoveryTitle: "" })).toBe(
      "Town plaza · Wilds of Cloverhollow",
    );

    // Higher-priority screen overlays still win if ever simultaneous.
    expect(
      formatDocumentTitle(world, plaza, {
        titleOpen: true,
        creditsOpen: false,
        discoveryTitle: "Blacklight Lantern",
      }),
    ).toBe("Wilds of Cloverhollow");
    expect(
      formatDocumentTitle(world, plaza, {
        titleOpen: false,
        creditsOpen: true,
        discoveryTitle: "Blacklight Lantern",
      }),
    ).toBe("Thank You for Playing · Wilds of Cloverhollow");
    expect(
      formatDocumentTitle(world, plaza, {
        titleOpen: false,
        creditsOpen: false,
        bookmarksOpen: true,
        discoveryTitle: "Blacklight Lantern",
      }),
    ).toBe("Storybook Saves · Wilds of Cloverhollow");
    expect(
      formatDocumentTitle(world, plaza, {
        titleOpen: false,
        creditsOpen: false,
        defeatOpen: true,
        discoveryTitle: "Blacklight Lantern",
      }),
    ).toBe("Catching a Breath · Wilds of Cloverhollow");
  });

  it("exposes activeTitle() and fires card-close foley + light haptic on dismiss", () => {
    const initial = createState(world, newGameFixture);
    const unlocked = createState(world, {
      ...newGameFixture,
      variables: { has_lantern: true },
    });
    const cues: SoundCue[] = [];
    const effects: CompanionAudioEffect[] = [];
    const swallowed: string[] = [];
    let haptics = 0;
    let clearTapsCalls = 0;
    let invalidations = 0;
    const { card, openedViews, closeCount } = createCardRecorder();

    const controller = createDiscoveryController({
      world,
      card,
      initialState: initial,
      playCue: (cue) => cues.push(cue),
      playEffect: (effect) => effects.push(effect),
      lightHaptic: () => { haptics += 1; },
      swallow: (button) => swallowed.push(button),
      clearTaps: () => { clearTapsCalls += 1; },
      invalidate: () => { invalidations += 1; },
      preferenceAdapter: createMemoryPrefs(),
      autoBindKeyboard: false,
    });

    expect(controller.isOpen()).toBe(false);
    expect(controller.activeId()).toBeNull();
    expect(controller.activeTitle()).toBeNull();
    expect(controller.dismiss()).toBe(false);
    expect(effects).toEqual([]);
    expect(haptics).toBe(0);

    // Observe live Blacklight Lantern unlock and present the card.
    controller.observe(unlocked, true);
    controller.syncPresentation({
      canShow: true,
      inputMode: "keyboard",
      touchActive: false,
      tick: 42,
    });

    expect(controller.isOpen()).toBe(true);
    expect(controller.activeId()).toBe("lantern");
    expect(controller.activeTitle()).toBe("Blacklight Lantern");
    expect(openedViews).toHaveLength(1);
    expect(cues).toEqual(["item"]);
    expect(haptics).toBe(1);
    expect(effects).toEqual([]);

    // Dismissing closes the card, clears activeTitle, plays card-close, and triggers lightHaptic.
    expect(controller.dismiss()).toBe(true);
    expect(controller.isOpen()).toBe(false);
    expect(controller.activeId()).toBeNull();
    expect(controller.activeTitle()).toBeNull();
    expect(closeCount()).toBe(1);
    expect(effects).toEqual(["card-close"]);
    expect(haptics).toBe(2);
    expect(swallowed).toEqual(["confirm", "cancel"]);
    expect(clearTapsCalls).toBe(1);
    expect(invalidations).toBeGreaterThanOrEqual(2);

    // Backwards compatibility: playEffect is optional and dismiss still triggers lightHaptic.
    let optionalHaptics = 0;
    const { card: card2 } = createCardRecorder();
    const withoutEffect = createDiscoveryController({
      world,
      card: card2,
      initialState: initial,
      playCue: () => undefined,
      lightHaptic: () => { optionalHaptics += 1; },
      swallow: () => undefined,
      clearTaps: () => undefined,
      invalidate: () => undefined,
      preferenceAdapter: createMemoryPrefs(),
      autoBindKeyboard: false,
    });
    withoutEffect.observe(unlocked, true);
    withoutEffect.syncPresentation({
      canShow: true,
      inputMode: "keyboard",
      touchActive: false,
      tick: 84,
    });
    expect(withoutEffect.activeTitle()).toBe("Blacklight Lantern");
    expect(withoutEffect.dismiss()).toBe(true);
    expect(withoutEffect.activeTitle()).toBeNull();
    expect(optionalHaptics).toBe(2);
  });

  it("enforces Discovery Card ARIA semantics and strict < 585-line src/render/ budgets", () => {
    const cardSrc = readFileSync("src/ui/discovery-card.ts", "utf8");
    expect(cardSrc).toContain('aria-labelledby", "discovery-card-title"');
    expect(cardSrc).toContain('aria-describedby", "discovery-card-desc"');
    expect(cardSrc).toContain('title.id = "discovery-card-title"');
    expect(cardSrc).toContain('desc.id = "discovery-card-desc"');

    const entityLayerLines = lineCount("src/render/entity-layer.ts");
    const entityNpcsLines = lineCount("src/render/entity-npcs.ts");
    const mainLines = lineCount("src/main.ts");

    expect(entityLayerLines, "src/render/entity-layer.ts").toBeLessThan(420);
    expect(entityNpcsLines, "src/render/entity-npcs.ts").toBeLessThan(240);
    expect(mainLines, "src/main.ts").toBeLessThan(880);

    const renderFiles = readdirSync("src/render")
      .filter((name) => name.endsWith(".ts"))
      .sort()
      .map((name) => join("src/render", name));
    expect(renderFiles.length).toBeGreaterThan(20);
    for (const file of renderFiles) {
      const lines = lineCount(file);
      expect(lines, `${file} must be strictly < 585 lines (got ${lines})`).toBeLessThan(585);
    }
  });
});

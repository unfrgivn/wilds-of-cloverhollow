import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  createPostcardStampController,
  isPostcardStampId,
  nextPostcardStamp,
  parsePostcardStampId,
  POSTCARD_STAMP_IDS,
  POSTCARD_STAMP_KEY,
  POSTCARD_STAMP_META,
  type PostcardStampId,
  type PostcardStampStorage,
} from "../../src/platform/postcard-stamps";
import { createInputShortcuts, photoKeyAction } from "../../src/shell/input-shortcuts";
import { photoStampIcon as photoStampIconFromIcons } from "../../src/ui/photo-icons";
import { photoStampIcon } from "../../src/ui/postcard";
import { stampChipLabel } from "../../src/ui/postcard-frame-bar";
import {
  drawPostcardCornerStamp,
  postcardStampReserve,
  postcardStampScale,
} from "../../src/ui/postcard-stamp-paint";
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
  const match = ordered.find((group) => group.test.test(modulePath));
  return match?.name ?? null;
}

function makeMemoryStorage(initial: Record<string, string> = {}): PostcardStampStorage {
  const map = new Map<string, string>(Object.entries(initial));
  return {
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => { map.set(key, value); },
    removeItem: (key) => { map.delete(key); },
  };
}

describe("Milestone 376: Photo Mode Hand-Inked Storybook Postcard Corner Stamps", () => {
  it("parses, wraps, persists, and notifies subscribers resiliently in postcard-stamps.ts", () => {
    expect(POSTCARD_STAMP_KEY).toBe("cloverhollow-postcard-stamp");
    expect(POSTCARD_STAMP_IDS).toEqual(["none", "clover", "paw", "star", "music"]);
    expect(POSTCARD_STAMP_META.none).toMatchObject({ label: "No Stamp", shortLabel: "None" });
    expect(POSTCARD_STAMP_META.clover).toMatchObject({
      label: "Clover Seal", shortLabel: "Clover",
    });
    expect(POSTCARD_STAMP_META.paw).toMatchObject({ label: "Maddie Paw", shortLabel: "Maddie" });
    expect(POSTCARD_STAMP_META.star).toMatchObject({ label: "Star Gem", shortLabel: "Star" });
    expect(POSTCARD_STAMP_META.music).toMatchObject({
      label: "Melody Note", shortLabel: "Melody",
    });

    expect(isPostcardStampId("clover")).toBe(true);
    expect(isPostcardStampId("bogus")).toBe(false);
    expect(isPostcardStampId(42)).toBe(false);
    expect(parsePostcardStampId("paw")).toBe("paw");
    expect(parsePostcardStampId(null)).toBe("none");
    expect(parsePostcardStampId("unknown")).toBe("none");

    expect(nextPostcardStamp("none", 1)).toBe("clover");
    expect(nextPostcardStamp("clover", 1)).toBe("paw");
    expect(nextPostcardStamp("paw", 1)).toBe("star");
    expect(nextPostcardStamp("star", 1)).toBe("music");
    expect(nextPostcardStamp("music", 1)).toBe("none");
    expect(nextPostcardStamp("none", -1)).toBe("music");
    expect(nextPostcardStamp("clover", -1)).toBe("none");

    const store = makeMemoryStorage();
    const ctrl = createPostcardStampController(store);
    const seen: PostcardStampId[] = [];
    const unsubscribe = ctrl.subscribe((stamp) => seen.push(stamp));
    expect(ctrl.get()).toBe("none");
    expect(ctrl.step(1)).toBe("clover");
    expect(store.getItem(POSTCARD_STAMP_KEY)).toBe("clover");
    expect(ctrl.step(1)).toBe("paw");
    expect(ctrl.step(-1)).toBe("clover");
    expect(ctrl.set("music")).toBe("music");
    unsubscribe();
    expect(ctrl.set("star")).toBe("star");
    expect(seen).toEqual(["clover", "paw", "clover", "music"]);

    // Resilient fallback when storage throws or is null.
    const throwingStore: PostcardStampStorage = {
      getItem: () => { throw new Error("blocked"); },
      setItem: () => { throw new Error("quota"); },
      removeItem: () => { throw new Error("blocked"); },
    };
    const fallbackCtrl = createPostcardStampController(throwingStore);
    expect(fallbackCtrl.get()).toBe("none");
    expect(fallbackCtrl.step(1)).toBe("clover");
    expect(fallbackCtrl.get()).toBe("clover");

    const memCtrl = createPostcardStampController(null);
    expect(memCtrl.get()).toBe("none");
    expect(memCtrl.step(-1)).toBe("music");
    expect(memCtrl.get()).toBe("music");
  });

  it("maps KeyT to 'stamp' in photoKeyAction and dispatches T / Shift+T only in Photo Mode", () => {
    expect(photoKeyAction("KeyT")).toBe("stamp");
    expect(stampChipLabel("none")).toBe("Stamp: None");
    expect(stampChipLabel("clover")).toBe("✿ Clover");
    expect(stampChipLabel("paw")).toBe("♥ Maddie");
    expect(stampChipLabel("star")).toBe("★ Star");
    expect(stampChipLabel("music")).toBe("♪ Melody");

    let photoMode = false;
    const deltas: (-1 | 1)[] = [];
    const shortcuts = createInputShortcuts({
      getContext: () => ({
        state: {
          dialogue: null, battle: null, arcade: null, journalOpen: false,
          transition: null, finale: null, cutscene: undefined,
        },
        titleMode: null, qaMenuOpen: false, qaConsoleOpen: false, qaBlocked: false, photoMode,
      }),
      getBattlePeekOpen: () => false,
      setBattlePeek: () => undefined,
      setPhotoMode: (open) => { photoMode = open; },
      snapPostcard: () => undefined,
      onCyclePhotoStamp: (delta) => { deltas.push(delta ?? 1); },
      journal: {
        hasOpenOverlay: () => false, dismissOverlay: () => false, stepOverlay: () => false,
        stepPage: () => undefined, scrollActivePage: () => false,
        navigateFocus: () => false, activateFocused: () => false,
      },
      gamepad: {
        poll: () => [], consumeActivity: () => false, consumePhotoAction: () => null,
        consumeBumperStep: () => 0, consumeNavStep: () => null,
        consumeConfirmEdge: () => false, rightStickY: () => 0, clearTaps: () => undefined,
      },
      clearKeyboardTaps: () => undefined,
      swallow: () => undefined,
      playChoiceMove: () => undefined,
      invalidate: () => undefined,
    });

    const pressT = (shiftKey = false): void => {
      shortcuts.handleKeydown({
        code: "KeyT", repeat: false, shiftKey, target: null,
        preventDefault: () => undefined, stopPropagation: () => undefined,
      });
    };

    pressT(false);
    expect(deltas).toEqual([]);

    photoMode = true;
    pressT(false);
    pressT(true);
    expect(deltas).toEqual([1, -1]);
  });

  it("keeps 'none' stamp strictly zero-reserve & zero-draw while scaling active stamps", () => {
    expect(postcardStampScale(1362)).toBe(1);
    expect(postcardStampReserve(1362, "none")).toBe(0);
    for (const stamp of ["clover", "paw", "star", "music"] as const) {
      expect(postcardStampReserve(1362, stamp)).toBeGreaterThan(80);
    }

    let calls = 0;
    const probe = new Proxy<Record<string, unknown>>(
      {},
      {
        get: () => () => { calls += 1; },
      },
    );
    // Calling with "none" must return immediately before touching ctx.
    const invokeNone = (ctx: unknown): void => {
      if (ctx !== null && typeof ctx === "object") {
        Reflect.apply(drawPostcardCornerStamp, undefined, [ctx, 1362, 829, "none"]);
      }
    };
    invokeNone(probe);
    expect(calls).toBe(0);
  });

  it("enforces zero-<text> SVG, ui-overlays routing, strict line caps, and hygiene gates", () => {
    expect(photoStampIcon).toBe(photoStampIconFromIcons);

    const iconSrc = readFileSync("src/ui/photo-icons.ts", "utf8");
    expect(iconSrc).toContain('svgElement("svg", "photo-touch-stamp-icon")');
    expect(iconSrc).not.toMatch(/<text\b|svgElement\(\s*["']text["']/i);

    const stampsSrc = readFileSync("src/platform/postcard-stamps.ts", "utf8");
    expect(stampsSrc).not.toMatch(/\bfrom\s+["']/);

    expect(routeModule("/repo/src/platform/postcard-stamps.ts")).toBe("ui-overlays");
    expect(routeModule("/repo/src/ui/postcard-stamp-paint.ts")).toBe("ui-overlays");

    expect(lineCount("src/platform/postcard-stamps.ts")).toBeLessThan(130);
    expect(lineCount("src/ui/postcard-stamp-paint.ts")).toBeLessThan(190);
    expect(lineCount("src/ui/photo-icons.ts")).toBeLessThan(60);
    expect(lineCount("src/ui/postcard.ts")).toBeLessThan(420);
    expect(lineCount("src/ui/postcard-canvas.ts")).toBeLessThan(390);
    expect(lineCount("src/shell/input-shortcuts.ts")).toBeLessThanOrEqual(496);

    const touchedTs = [
      "src/platform/postcard-stamps.ts",
      "src/ui/postcard-stamp-paint.ts",
      "src/ui/postcard-canvas.ts",
      "src/ui/photo-icons.ts",
      "src/ui/postcard.ts",
      "src/ui/postcard-frame-bar.ts",
      "src/shell/overlay-gates.ts",
      "src/shell/input-shortcuts.ts",
      "src/shell/photo-actions.ts",
      "src/shell/photo-flow.ts",
    ];
    for (const file of touchedTs) {
      const src = readFileSync(file, "utf8");
      for (const [idx, line] of src.split("\n").entries()) {
        expect(line.length, `${file}:${idx + 1} exceeds 100 cols`).toBeLessThanOrEqual(100);
      }
    }

    const allFiles = listTsFiles("src").filter((file) => file !== "src/core/types.ts");
    for (const file of allFiles) {
      const lines = lineCount(file);
      expect(lines, `${file} must stay <= 500 lines (got ${lines})`).toBeLessThanOrEqual(500);
    }
  });
});

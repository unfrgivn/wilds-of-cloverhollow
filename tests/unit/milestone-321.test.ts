import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { loadContent } from "../../src/content/load";
import { createState } from "../../src/core";
import {
  buildCreditsView,
  cropCreditFrame,
  resolveCreditPortrait,
  type AtlasFrameResolver,
} from "../../src/shell/journal-view-model";
import { resolveCreditPortrait as resolveCreditFromAssets } from "../../src/shell/assets";
import { resolveCreditPortrait as resolveCreditFromViewModels } from "../../src/shell/view-models";
import { atlasImage, atlasImagePath, parseAtlasJson } from "../../src/ui/atlas";
import {
  cropPortraitFrame,
  PORTRAITS_ATLAS,
  PORTRAITS_CAST_ATLAS,
} from "../../src/ui/portraits";

const { world, fixtures } = loadContent();

function makeDiskAtlasResolver(includePortraits: boolean): AtlasFrameResolver {
  const cache = new Map<string, ReturnType<typeof parseAtlasJson>>();
  return {
    atlasFrame: (file, frameName) => {
      if (!includePortraits && (file === PORTRAITS_ATLAS || file === PORTRAITS_CAST_ATLAS)) {
        return null;
      }
      let sheet = cache.get(file);
      if (sheet === undefined) {
        const diskPath = join("public", file);
        if (!existsSync(diskPath)) return null;
        const parsed: unknown = JSON.parse(readFileSync(diskPath, "utf8"));
        sheet = parseAtlasJson(parsed, file);
        cache.set(file, sheet);
      }
      if (sheet.frames[frameName] === undefined) return null;
      return atlasImage(sheet, `./${atlasImagePath(file, sheet)}`, frameName);
    },
  };
}

function walkTsFiles(dir: string): string[] {
  const out: string[] = [];
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    const stat = statSync(full);
    if (stat.isDirectory()) out.push(...walkTsFiles(full));
    else if (name.endsWith(".ts")) out.push(full);
  }
  return out;
}

describe("Milestone 320: Hand-Painted Happy Watercolor Portraits in Ending Credits", () => {
  const fullResolver = makeDiskAtlasResolver(true);
  const stickerOnlyResolver = makeDiskAtlasResolver(false);

  it("re-exports resolveCreditPortrait identically from view-models and assets", () => {
    expect(resolveCreditFromViewModels).toBe(resolveCreditPortrait);
    expect(resolveCreditFromAssets).toBe(resolveCreditPortrait);
  });

  it("resolves happy bust portraits for reunited friends and all 6 Valley Leaders", () => {
    const expectedCast: readonly {
      name: string;
      atlasFile: string;
      atlasImageFile: string;
      frame: string;
    }[] = [
      {
        name: "Maddie",
        atlasFile: PORTRAITS_ATLAS,
        atlasImageFile: "./assets/portraits/portraits.webp",
        frame: "maddie_happy",
      },
      {
        name: "Sue",
        atlasFile: PORTRAITS_ATLAS,
        atlasImageFile: "./assets/portraits/portraits.webp",
        frame: "sue_happy",
      },
      {
        name: "Jordan",
        atlasFile: PORTRAITS_ATLAS,
        atlasImageFile: "./assets/portraits/portraits.webp",
        frame: "jordan_happy",
      },
      {
        name: "Milo",
        atlasFile: PORTRAITS_ATLAS,
        atlasImageFile: "./assets/portraits/portraits.webp",
        frame: "milo_happy",
      },
      {
        name: "Hooded Kid",
        atlasFile: PORTRAITS_ATLAS,
        atlasImageFile: "./assets/portraits/portraits.webp",
        frame: "milo_happy",
      },
      {
        name: "Mr. Pip",
        atlasFile: PORTRAITS_CAST_ATLAS,
        atlasImageFile: "./assets/portraits/portraits-cast.webp",
        frame: "arcade-keeper_happy",
      },
      {
        name: "Ms. Coral",
        atlasFile: PORTRAITS_CAST_ATLAS,
        atlasImageFile: "./assets/portraits/portraits-cast.webp",
        frame: "lifeguard_happy",
      },
      {
        name: "Mrs. Flurry",
        atlasFile: PORTRAITS_CAST_ATLAS,
        atlasImageFile: "./assets/portraits/portraits-cast.webp",
        frame: "lodge-keeper_happy",
      },
      {
        name: "Ms. Rowan",
        atlasFile: PORTRAITS_CAST_ATLAS,
        atlasImageFile: "./assets/portraits/portraits-cast.webp",
        frame: "art-teacher_happy",
      },
      {
        name: "Mr. Bell",
        atlasFile: PORTRAITS_CAST_ATLAS,
        atlasImageFile: "./assets/portraits/portraits-cast.webp",
        frame: "principal_happy",
      },
      {
        name: "Chef Mateo",
        atlasFile: PORTRAITS_CAST_ATLAS,
        atlasImageFile: "./assets/portraits/portraits-cast.webp",
        frame: "taco-chef_happy",
      },
      {
        name: "Fizzy Mr. Pip",
        atlasFile: PORTRAITS_CAST_ATLAS,
        atlasImageFile: "./assets/portraits/portraits-cast.webp",
        frame: "arcade-keeper_happy",
      },
      {
        name: "Calm Chef Mateo",
        atlasFile: PORTRAITS_CAST_ATLAS,
        atlasImageFile: "./assets/portraits/portraits-cast.webp",
        frame: "taco-chef_happy",
      },
    ];

    for (const item of expectedCast) {
      const raw = fullResolver.atlasFrame(item.atlasFile, item.frame);
      expect(raw, `missing portrait frame ${item.frame}`).not.toBeNull();
      const resolved = resolveCreditPortrait(
        {
          name: item.name,
          image: { atlas: "assets/critters/frog/frog.json", frame: "calm_idle_01" },
        },
        fullResolver,
      );
      expect(resolved).toEqual({
        src: item.atlasImageFile,
        atlas: raw!.atlas,
        frame: cropPortraitFrame(raw!.frame, "bust"),
      });
    }
  });

  it("keeps wild critter stickers and falls back when portrait atlases are absent", () => {
    const humanStickerIds = new Set([
      "hooded-kid",
      "arcade-keeper",
      "lodge-keeper",
      "lifeguard",
      "art-teacher",
      "principal",
      "taco-chef",
    ]);

    const wildStickers = world.stickers.catalogue.filter((s) => !humanStickerIds.has(s.id));
    expect(wildStickers.length).toBe(21);

    for (const sticker of wildStickers) {
      const critter = world.critters[sticker.critter];
      expect(critter).toBeDefined();
      const raw = fullResolver.atlasFrame(critter!.atlas, sticker.frame);
      expect(raw).not.toBeNull();
      const resolved = resolveCreditPortrait(
        { name: sticker.name, image: { atlas: critter!.atlas, frame: sticker.frame } },
        fullResolver,
      );
      expect(resolved).toEqual({
        ...raw!,
        frame: cropCreditFrame(raw!.frame),
      });
      expect(resolved!.src).not.toContain("portraits");
    }

    // Minimal resolver without portrait atlases falls back cleanly to sprite/sticker art.
    const maddieParty = world.party.maddie;
    expect(maddieParty).toBeDefined();
    const fallbackMaddie = resolveCreditPortrait(
      { name: "Maddie", image: { atlas: maddieParty!.atlas, frame: "down_idle_01" } },
      stickerOnlyResolver,
    );
    const rawMaddie = stickerOnlyResolver.atlasFrame(maddieParty!.atlas, "down_idle_01");
    expect(rawMaddie).not.toBeNull();
    expect(fallbackMaddie).toEqual({
      ...rawMaddie!,
      frame: cropCreditFrame(rawMaddie!.frame),
    });
  });

  it("wires happy portraits across buildCreditsView for friends and all 24 stickers", () => {
    const fixture = fixtures["new-game"];
    if (fixture === undefined) throw new Error("Missing new-game fixture");
    const state = {
      ...createState(world, fixture, 1),
      finale: "credits" as const,
      stickers: world.stickers.catalogue.map((s) => s.id),
    };
    const view = buildCreditsView(world, state, fullResolver);
    expect(view.visible).toBe(true);

    const byName = new Map(view.entries.map((entry) => [entry.name, entry]));
    for (const portraitName of [
      "Maddie",
      "Milo",
      "Mr. Pip",
      "Mrs. Flurry",
      "Ms. Coral",
      "Ms. Rowan",
      "Mr. Bell",
      "Chef Mateo",
    ]) {
      const entry = byName.get(portraitName);
      expect(entry, `missing credits entry for ${portraitName}`).toBeDefined();
      expect(entry!.image?.src).toMatch(/portraits(?:-cast)?\.webp$/);
    }

    const frog = byName.get("Fountain Frog");
    expect(frog?.image?.src).toContain("critters/frog/");
    const pup = byName.get("Pond Pup");
    expect(pup?.image?.src).toContain("critters/pup/");
  });
});

describe("Milestone 320: Journal OPTIONS Gentle Timing Modernization & Craft Guardrails", () => {
  it("uses modernized Gentle Timing copy and removes legacy calm-down wording", () => {
    const source = readFileSync("src/ui/journal-options.ts", "utf8");
    expect(source).toContain("Luckier Great & dodge odds in battles");
    expect(source).not.toContain("Wider windows in calm-downs");
  });

  it("keeps every src/ui/*.ts < 560 lines and non-types.ts src/**/*.ts <= 780", () => {
    for (const file of walkTsFiles("src")) {
      const lines = readFileSync(file, "utf8").split("\n").length;
      if (file.startsWith("src/ui/")) {
        expect(lines, `${file} exceeds 560 lines`).toBeLessThan(560);
      }
      if (!file.endsWith("types.ts")) {
        expect(lines, `${file} exceeds 780 lines`).toBeLessThanOrEqual(780);
      }
    }
  });

  it("commits valid vision-reviewed JPEG artifacts for Milestone 320", () => {
    for (const reviewPath of [
      "art/review/m320-credits-portraits-1280.jpg",
      "art/review/m320-options-gentle-1280.jpg",
    ]) {
      expect(existsSync(reviewPath), `missing ${reviewPath}`).toBe(true);
      const bytes = readFileSync(reviewPath);
      expect(bytes[0]).toBe(0xff);
      expect(bytes[1]).toBe(0xd8);
    }
  });
});

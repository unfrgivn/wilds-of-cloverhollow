import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { loadContent } from "../../src/content/load";
import { createState, type State } from "../../src/core";
import {
  CAST_MEMBER_IDS,
  evaluateCastDirectory,
  type CastDirectoryState,
  type CastMemberId,
} from "../../src/core/cast-directory";
import {
  CAST_EXPRESSION_ORDER,
  CAST_FILTERS,
  HEADER_CAST_MARKUP,
  stepCastFilter,
} from "../../src/ui/journal-cast";
import {
  EXPRESSION_CAST_IDS,
  PORTRAIT_EXPRESSIONS,
  expressionAtlasForCast,
} from "../../src/ui/portraits";
import { chunkGroups } from "../../vite.config";

const content = loadContent();
const world = content.world;
const rawNewGame = content.fixtures["new-game"];
if (rawNewGame === undefined) throw new Error("Missing new-game fixture");
const newGameFixture = rawNewGame;

function lineCount(filePath: string): number {
  return readFileSync(filePath, "utf8").trimEnd().split("\n").length;
}

function routeModule(modulePath: string): string | null {
  const ordered = [...chunkGroups].sort((a, b) => b.priority - a.priority);
  return ordered.find((group) => group.test.test(modulePath))?.name ?? null;
}

function withStoryVars(vars: Record<string, unknown>): {
  storyVariable: (ink: string, name: string) => unknown;
} {
  return { storyVariable: (_ink, name) => vars[name] };
}

function readAtlasFrames(relativeAtlasPath: string): Record<string, unknown> {
  const raw: unknown = JSON.parse(readFileSync(join("public", relativeAtlasPath), "utf8"));
  if (typeof raw !== "object" || raw === null || !("frames" in raw)) {
    throw new Error(`Invalid atlas JSON: ${relativeAtlasPath}`);
  }
  const frames = raw.frames;
  if (typeof frames !== "object" || frames === null) {
    throw new Error(`Missing frames in ${relativeAtlasPath}`);
  }
  return Object.fromEntries(Object.entries(frames));
}

describe("Milestone 314: Fae's Illustrated Cast Yearbook & 5-Expression Portrait Viewer", () => {
  it("evaluates fresh, mid-game, and complete 22/22 Cast Yearbook states accurately", () => {
    const fresh: State = createState(world, newGameFixture);
    const freshDir = evaluateCastDirectory(world, fresh);

    expect(freshDir.totalCount).toBe(22);
    expect(freshDir.entries).toHaveLength(22);
    expect(freshDir.metCount).toBe(3);
    expect(freshDir.complete).toBe(false);

    const freshMetIds = freshDir.entries.filter((e) => e.met).map((e) => e.id);
    expect(freshMetIds).toEqual(["fae", "maddie", "mom"]);
    expect(freshDir.entries.filter((e) => e.group === "party")).toHaveLength(7);
    expect(freshDir.entries.filter((e) => e.group === "town")).toHaveLength(9);
    expect(freshDir.entries.filter((e) => e.group === "leaders")).toHaveLength(6);

    // Mid-game: Sue joined, Mr. Pip calmed, Dad & Coach Ash met.
    const midWorld = withStoryVars({
      sue_joined: true,
      met_dad: true,
      has_lasso: true,
      vignette_coral_seen: true,
      milo_revealed: false,
    });
    const midState: CastDirectoryState = {
      ...fresh,
      area: "plaza",
      party: [...fresh.party, { id: "sue" }],
      stickers: ["arcade-keeper"],
      critters: { "arcade-keeper": "calm" },
    };
    const midDir = evaluateCastDirectory(midWorld, midState);
    expect(midDir.metCount).toBe(12);
    expect(midDir.entries.find((e) => e.id === "sue")?.statusLabel).toBe("Party");
    expect(midDir.entries.find((e) => e.id === "dad")?.statusLabel).toBe("Family");
    expect(midDir.entries.find((e) => e.id === "coach")?.statusLabel).toBe("Friend");
    expect(midDir.entries.find((e) => e.id === "arcade-keeper")?.statusLabel).toBe("Calmed ★");
    expect(midDir.entries.find((e) => e.id === "lifeguard")?.statusLabel).toBe("Met");
    expect(midDir.entries.find((e) => e.id === "lodge-keeper")?.met).toBe(false);

    // Post-finale complete: all 22 friends met & Milo revealed.
    const fullWorld = withStoryVars({
      sue_joined: true,
      jordan_joined: true,
      met_dad: true,
      barnaby_gift: true,
      story_time: true,
      has_lasso: true,
      rosie_cottage_visited: true,
      buster_reward: true,
      sanctuary_visited: true,
      market_visited: true,
      parlor_visited: true,
      milo_revealed: true,
    });
    const fullState: CastDirectoryState = {
      ...fresh,
      area: "sanctuary",
      party: [...fresh.party, { id: "sue" }, { id: "jordan" }],
      stickers: [
        "arcade-keeper",
        "lifeguard",
        "lodge-keeper",
        "art-teacher",
        "principal",
        "taco-chef",
        "hooded-kid",
      ],
      critters: {
        "arcade-keeper": "calm",
        lifeguard: "calm",
        "lodge-keeper": "calm",
        "art-teacher": "calm",
        principal: "calm",
        "taco-chef": "calm",
        "hooded-kid": "calm",
      },
    };
    const fullDir = evaluateCastDirectory(fullWorld, fullState);
    expect(fullDir.metCount).toBe(22);
    expect(fullDir.complete).toBe(true);
    const milo = fullDir.entries.find((e) => e.id === "milo");
    expect(milo).toBeDefined();
    expect(milo?.met).toBe(true);
    expect(milo?.portraitId).toBe("milo");
    expect(milo?.displayName).toBe("Milo");
    expect(milo?.role).toBe("Classmate & Artist");
    expect(milo?.homeArea).toBe("Milo's Sketch Loft");
    expect(milo?.statusLabel).toBe("Reunited ★");
  });

  it("enforces strict spec.md §1.2 Milo secrecy with zero /milo/i pre-reveal at 21/22", () => {
    const fresh: State = createState(world, newGameFixture);
    const preRevealWorld = withStoryVars({
      sue_joined: true,
      jordan_joined: true,
      met_dad: true,
      barnaby_gift: true,
      story_time: true,
      has_lasso: true,
      rosie_cottage_visited: true,
      buster_reward: true,
      sanctuary_visited: true,
      market_visited: true,
      parlor_visited: true,
      milo_loft_visited: true,
      milo_beat_school: true,
      milo_beat_plaza: true,
      milo_beat_bay: true,
      milo_beat_pass: true,
      milo_beat_loft: true,
      milo_revealed: false,
    });
    const preRevealState: CastDirectoryState = {
      ...fresh,
      area: "milo-house",
      party: [...fresh.party, { id: "sue" }, { id: "jordan" }],
      stickers: world.stickers.catalogue.map((s) => s.id),
      critters: Object.fromEntries(Object.keys(world.critters).map((id) => [id, "calm" as const])),
    };

    const summary = evaluateCastDirectory(preRevealWorld, preRevealState);
    expect(summary.metCount).toBe(21);
    expect(summary.complete).toBe(false);
    expect(JSON.stringify(summary)).not.toMatch(/milo/i);

    const mystery = summary.entries.find((e) => e.id === "mystery-friend");
    expect(mystery).toBeDefined();
    expect(mystery?.met).toBe(false);
    expect(mystery?.portraitId).toBeNull();
    expect(mystery?.displayName).toBe("???");
    expect(mystery?.role).toBe("Mystery Friend");
    expect(mystery?.homeArea).toBe("Somewhere in the Valley");
    expect(mystery?.statusLabel).toBe("Unmet");
  });

  it("resolves all 110 (22x5) expression frames across portraits & portraits-cast atlases", () => {
    expect(CAST_MEMBER_IDS).toHaveLength(22);
    expect(new Set(CAST_MEMBER_IDS)).toEqual(new Set(EXPRESSION_CAST_IDS));
    expect(CAST_EXPRESSION_ORDER.map((e) => e.id)).toEqual([
      "neutral",
      "happy",
      "surprised",
      "determined",
      "worried",
    ]);
    expect(new Set(CAST_EXPRESSION_ORDER.map((e) => e.id))).toEqual(new Set(PORTRAIT_EXPRESSIONS));

    const atlasCache = new Map<string, Record<string, unknown>>();
    let verifiedFrames = 0;
    for (const id of CAST_MEMBER_IDS) {
      const atlasPath = expressionAtlasForCast(id);
      let frames = atlasCache.get(atlasPath);
      if (frames === undefined) {
        frames = readAtlasFrames(atlasPath);
        atlasCache.set(atlasPath, frames);
      }
      for (const expr of PORTRAIT_EXPRESSIONS) {
        const key = `${id}_${expr}`;
        expect(frames[key], `Missing ${key} in ${atlasPath}`).toBeDefined();
        verifiedFrames += 1;
      }
    }
    expect(verifiedFrames).toBe(110);
  });

  it("routes chunks cleanly, steps filters with wrap-around, and obeys line & col gates", () => {
    expect(routeModule("/repo/src/ui/journal-cast.ts")).toBe("ui-journal-modals");
    expect(routeModule("/repo/src/core/cast-directory.ts")).toBe("core-engine");

    expect(HEADER_CAST_MARKUP).toContain("#47321f");
    expect(HEADER_CAST_MARKUP).not.toMatch(/<text\b/i);

    expect(CAST_FILTERS).toEqual(["all", "party", "town", "leaders"]);
    expect(stepCastFilter("all", 1)).toBe("party");
    expect(stepCastFilter("leaders", 1)).toBe("all");
    expect(stepCastFilter("all", -1)).toBe("leaders");

    expect(lineCount("src/core/cast-directory.ts")).toBeLessThan(290);
    expect(lineCount("src/ui/journal-cast.ts")).toBeLessThan(360);
    expect(lineCount("src/ui/journal-field-note.ts")).toBeLessThan(450);

    const uiFiles = readdirSync("src/ui")
      .filter((name) => name.endsWith(".ts"))
      .sort();
    for (const file of uiFiles) {
      const count = lineCount(join("src/ui", file));
      expect(count, `src/ui/${file} must stay < 560 lines (got ${count})`).toBeLessThan(560);
    }

    for (const file of [
      "src/core/cast-directory.ts",
      "src/ui/journal-cast.ts",
      "src/ui/journal-field-note.ts",
      "src/ui/journal-field-note-data.ts",
      "src/shell/journal-view-model.ts",
    ]) {
      const lines = readFileSync(file, "utf8").split("\n");
      for (const [idx, line] of lines.entries()) {
        expect(line.length, `${file}:${idx + 1} exceeds 100 cols`).toBeLessThanOrEqual(100);
      }
    }

    // Keep unused CastMemberId type check strict.
    const sampleId: CastMemberId = "fae";
    expect(CAST_MEMBER_IDS).toContain(sampleId);
  });
});

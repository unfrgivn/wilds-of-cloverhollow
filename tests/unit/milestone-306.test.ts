import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { loadContent } from "../../src/content/load";
import { createState, STAR_GEM_VARIABLES, type State } from "../../src/core";
import { setInkVariables } from "../../src/core/ink";
import {
  evaluateStoryChronicle,
  evaluateStoryChronicleWithHint,
  STORY_SCENE_CUTSCENE_IDS,
} from "../../src/core/story-chronicle";
import {
  formatChronicleChapter,
  storyHintSignature,
} from "../../src/ui/journal-chronicle-story";
import { stripComments } from "../../tools/purity";

const { world, fixtures } = loadContent();
const loadedFixture = fixtures["new-game"];
if (loadedFixture === undefined) throw new Error("new-game fixture missing");
const newGameFixture = loadedFixture;

function lineCount(filePath: string): number {
  return readFileSync(filePath, "utf8").trimEnd().split("\n").length;
}

function makeState(options?: {
  area?: string;
  variables?: Record<string, boolean | number>;
  critters?: Partial<State["critters"]>;
  cutscenesSeen?: string[];
  finale?: State["finale"];
}): State {
  const base = createState(world, newGameFixture);
  const area = options?.area ?? base.area;
  const targetArea = world.areas[area];
  const firstSpawn = targetArea !== undefined ? Object.values(targetArea.spawns)[0] : undefined;
  const player = firstSpawn !== undefined ? { x: firstSpawn.x, y: firstSpawn.y } : base.player;
  const ink =
    options?.variables !== undefined
      ? setInkVariables(base.ink, options.variables)
      : base.ink;
  const critters: State["critters"] = { ...base.critters };
  if (options?.critters !== undefined) {
    for (const [id, mood] of Object.entries(options.critters)) {
      if (mood !== undefined) critters[id] = mood;
    }
  }
  return {
    ...base,
    area,
    player,
    ink,
    critters,
    cutscenesSeen: options?.cutscenesSeen ?? base.cutscenesSeen,
    finale: options?.finale ?? null,
  };
}

describe("Milestone 306: Current Chapter Story Guidance Banner in Valley Chronicle", () => {
  it("attaches structured storyHint across early-game, mid-game, and post-finale states", () => {
    // Backwards-compatible minimal evaluateStoryChronicle omits storyHint cleanly.
    const minimal = evaluateStoryChronicle(
      { storyVariable: () => false },
      { ink: "", cutscenesSeen: [] },
    );
    expect(minimal.storyHint).toBeUndefined();
    expect(storyHintSignature(minimal.storyHint)).toBe("none");

    // 1. Early-game: fresh Plaza (fountain frog uncalmed).
    const early = evaluateStoryChronicleWithHint(
      world,
      makeState({ area: "plaza", variables: { ate_breakfast: true } }),
    );
    expect(early.storyHint).toBeDefined();
    if (early.storyHint !== undefined) {
      expect(early.storyHint.chapter).toBe("Act 1");
      expect(formatChronicleChapter(early.storyHint)).toBe("Chapter 1 · Town Plaza Fountain");
      expect(early.storyHint.whereNext).toBe("Right here in Town plaza");
      expect(early.storyHint.whatToDo).toContain("Chaos Frog");
      expect(early.storyHint.maddieLine.length).toBeGreaterThan(0);
      expect(early.storyHint.complete).toBe(false);
    }

    // 2. Mid-game: after calming fountain frog -> heading into Cloverhollow School.
    const mid = evaluateStoryChronicleWithHint(
      world,
      makeState({
        area: "plaza",
        variables: { ate_breakfast: true },
        critters: { "fountain-frog": "calm" },
      }),
    );
    expect(mid.storyHint).toBeDefined();
    if (mid.storyHint !== undefined) {
      expect(mid.storyHint.chapter).toBe("Act 1");
      expect(formatChronicleChapter(mid.storyHint)).toBe("Chapter 1 · School Hallway");
      expect(mid.storyHint.whereNext).toContain("School");
      expect(mid.storyHint.whatToDo).toContain("nurse");
      expect(mid.storyHint.maddieLine.length).toBeGreaterThan(0);
      expect(storyHintSignature(mid.storyHint)).not.toBe(storyHintSignature(early.storyHint));
    }

    // 3. Post-finale: Star Gem hunt & 100% Complete.
    const postFinale = evaluateStoryChronicleWithHint(
      world,
      makeState({
        area: "park",
        variables: { festival_toast_done: true, has_lantern: true, milo_revealed: true },
      }),
    );
    expect(postFinale.storyHint).toBeDefined();
    if (postFinale.storyHint !== undefined) {
      expect(postFinale.storyHint.chapter).toBe("Post-Finale");
      expect(formatChronicleChapter(postFinale.storyHint)).toContain("Post-Finale ·");
      expect(postFinale.storyHint.whereNext).toBe("Right here in Meadow Park");
      expect(postFinale.storyHint.whatToDo).toContain("blacklight lantern");
      expect(postFinale.storyHint.complete).toBe(false);
    }

    const allGems: Record<string, boolean> = Object.fromEntries(
      STAR_GEM_VARIABLES.map((gem) => [gem, true]),
    );
    const complete = evaluateStoryChronicleWithHint(
      world,
      makeState({
        area: "cafe",
        variables: {
          festival_toast_done: true,
          gem_reward_all: true,
          milo_revealed: true,
          ...allGems,
        },
      }),
    );
    expect(complete.storyHint).toBeDefined();
    if (complete.storyHint !== undefined) {
      expect(complete.storyHint.chapter).toBe("Complete");
      expect(complete.storyHint.complete).toBe(true);
      expect(formatChronicleChapter(complete.storyHint)).toBe("★ Cloverhollow Complete");
      expect(complete.storyHint.whereNext).toContain("Cloverhollow is calm");
    }
  });

  it("enforces spec §1.2 Milo secrecy with zero /milo/i pre-reveal even with all 5 clues", () => {
    const preReveal = evaluateStoryChronicleWithHint(
      world,
      makeState({
        area: "enchanted",
        variables: {
          ate_breakfast: true,
          club_open: true,
          sue_joined: true,
          has_lantern: true,
          seal_open: true,
          heard_wish: true,
          milo_beat_school: true,
          milo_beat_plaza: true,
          milo_beat_bay: true,
          milo_beat_pass: true,
          milo_beat_loft: true,
          playground_swing_memory_seen: true,
          milo_revealed: false,
        },
        cutscenesSeen: [...STORY_SCENE_CUTSCENE_IDS],
      }),
    );
    expect(preReveal.cluesFound).toBe(5);
    expect(preReveal.mysterySolved).toBe(false);
    expect(preReveal.storyHint?.chapter).toBe("Finale");
    expect(JSON.stringify(preReveal)).not.toMatch(/milo/i);
  });

  it("enforces line caps, zero SVG <text>, aria-atomic, and reduced-motion CSS parity", () => {
    expect(lineCount("src/ui/journal-chronicle.ts")).toBeLessThan(340);
    expect(lineCount("src/ui/journal-chronicle.ts")).toBeLessThan(450);
    expect(lineCount("src/ui/journal-chronicle-story.ts")).toBeLessThan(120);

    const uiFiles = readdirSync("src/ui")
      .filter((name) => name.endsWith(".ts"))
      .sort()
      .map((name) => join("src/ui", name));
    for (const file of uiFiles) {
      const lines = lineCount(file);
      expect(lines, `${file} must stay < 560 lines (got ${lines})`).toBeLessThan(560);
    }

    for (const file of ["src/ui/journal-chronicle.ts", "src/ui/journal-chronicle-story.ts"]) {
      expect(stripComments(readFileSync(file, "utf8"))).not.toMatch(/<text\b/i);
    }

    const chronicleTs = readFileSync("src/ui/journal-chronicle.ts", "utf8");
    expect(chronicleTs).toContain('countPill.setAttribute("aria-live", "polite");');
    expect(chronicleTs).toContain('countPill.setAttribute("aria-atomic", "true");');

    const chronicleCss = readFileSync("src/ui/journal-chronicle.css", "utf8");
    expect(chronicleCss).toContain(".journal-chronicle-story[hidden]");
    expect(chronicleCss).toContain(".journal-chronicle-whisper { display: none; }");
    expect(chronicleCss).toContain(".journal-chronicle-maddie { width: 26px; height: 26px; }");
    expect(chronicleCss).toContain(':root[data-reduced-motion="on"] .journal-chronicle-story');
  });
});

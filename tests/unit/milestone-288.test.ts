import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { loadContent } from "../../src/content/load";
import {
  battleView,
  createState,
  type Battle,
  type BattleView,
  type PartyMember,
  type State,
} from "../../src/core";
import { buildBattleHudView } from "../../src/shell/view-models";
import { atlasImage, parseAtlasJson, type AtlasImage } from "../../src/ui/atlas";
import {
  battleMoodToExpression,
  evaluateBattlePortraits,
  type BattlePortraitMood,
} from "../../src/ui/battle-portraits";
import {
  cropPortraitFrame,
  PORTRAITS_ATLAS,
  speakerPortraitSource,
  type PortraitExpression,
} from "../../src/ui/portraits";

const { world, fixtures } = loadContent();

const portraitsRaw: unknown = JSON.parse(
  readFileSync("public/assets/portraits/portraits.json", "utf8"),
);
const portraitsSheet = parseAtlasJson(portraitsRaw, PORTRAITS_ATLAS);

const partyCommands: Record<string, string | null> = Object.fromEntries(
  Object.entries(world.party).map(([id, member]) => [id, member.command?.id ?? null]),
);

function lineCount(filePath: string): number {
  return readFileSync(filePath, "utf8").trimEnd().split("\n").length;
}

function listTsFiles(dir: string): string[] {
  return readdirSync(dir)
    .filter((name) => name.endsWith(".ts"))
    .sort()
    .map((name) => join(dir, name));
}

function makeBattle(overrides: Partial<Battle> = {}): Battle {
  return {
    critterId: "frog",
    den: null,
    entry: { x: 500, y: 500 },
    phase: "command",
    message: "How can Fae calm the frog?",
    revealed: 26,
    selected: 0,
    command: null,
    energy: 5,
    calm: 0,
    rest: {},
    check: null,
    lastGrade: null,
    feelings: ["zoomy", "curious"],
    answered: false,
    lanternPeek: false,
    turn: 1,
    windUp: null,
    rewardSticker: null,
    phaseTicks: 0,
    ...overrides,
  };
}

function makeParty(ids: readonly string[]): PartyMember[] {
  return ids.map((id) => ({
    id,
    xp: 0,
    x: 500,
    y: 500,
    facing: "down",
    motion: { distance: 0, moving: false },
    stillTicks: 0,
    trail: [],
  }));
}

function stateWithBattle(battle: Battle, partyIds: readonly string[]): State {
  const fixture = fixtures["plaza-party"];
  if (fixture === undefined) throw new Error("Missing plaza-party fixture");
  const base = createState(world, fixture, 1);
  return { ...base, party: makeParty(partyIds), battle };
}

function viewFor(
  battle: Battle,
  partyIds: readonly string[] = ["maddie", "sue", "jordan"],
): BattleView {
  const computed = battleView(world, stateWithBattle(battle, partyIds));
  if (computed === null) throw new Error("Expected BattleView");
  return computed;
}

function resolveRealPortrait(
  speaker: string | null,
  expression?: PortraitExpression,
): AtlasImage | null {
  const source = speakerPortraitSource(world, speaker, expression);
  if (source === null || source.atlas !== PORTRAITS_ATLAS) return null;
  const image = atlasImage(portraitsSheet, source.atlas, source.frame);
  return { ...image, frame: cropPortraitFrame(image.frame, source.cropMode) };
}

describe("Milestone 283: Live 5-Expression Battle Party Portraits & Crowned Bookmarks", () => {
  it("maps all 6 BattlePortraitMood values exhaustively to valid portraits.json frames", () => {
    const expected: Record<BattlePortraitMood, PortraitExpression> = {
      cozy: "neutral",
      eager: "determined",
      cheering: "happy",
      radiant: "happy",
      flustered: "worried",
      startled: "surprised",
    };

    const allMoods: readonly BattlePortraitMood[] = [
      "cozy",
      "eager",
      "cheering",
      "radiant",
      "flustered",
      "startled",
    ];

    for (const mood of allMoods) {
      const expr = battleMoodToExpression(mood);
      expect(expr).toBe(expected[mood]);
      for (const castId of ["fae", "maddie", "sue", "jordan"] as const) {
        const entry = portraitsSheet.frames[`${castId}_${expr}`];
        expect(entry, `${castId}_${expr} in portraits.json`).toBeDefined();
      }
    }
  });

  it("passes live determined, neutral, happy, and worried expressions in battle", () => {
    const capture = (
      battle: Battle,
      energy = battle.energy,
      viewOverride?: BattleView,
    ): {
      calls: Array<{ id: string; expression: PortraitExpression | undefined }>;
      items: ReturnType<typeof evaluateBattlePortraits>;
    } => {
      const calls: Array<{ id: string; expression: PortraitExpression | undefined }> = [];
      const items = evaluateBattlePortraits({
        battle,
        view: viewOverride ?? viewFor(battle),
        partyIds: ["maddie", "sue", "jordan"],
        partyCommands,
        energy,
        resolveImage: (id, expression) => {
          calls.push({ id, expression });
          return resolveRealPortrait(id, expression);
        },
      });
      return { calls, items };
    };

    // 1. Command phase: active actor is determined, bench companions stay neutral.
    const faeTurn = capture(makeBattle({ phase: "command", actorIndex: 0 }));
    expect(faeTurn.calls).toEqual([
      { id: "fae", expression: "determined" },
      { id: "maddie", expression: "neutral" },
      { id: "sue", expression: "neutral" },
      { id: "jordan", expression: "neutral" },
    ]);
    expect(faeTurn.items.every((item) => item.image !== null)).toBe(true);

    const sueTurn = capture(makeBattle({ phase: "command", actorIndex: 2 }));
    expect(sueTurn.calls).toEqual([
      { id: "fae", expression: "neutral" },
      { id: "maddie", expression: "neutral" },
      { id: "sue", expression: "determined" },
      { id: "jordan", expression: "neutral" },
    ]);

    // 2. Active timing check: acting member is determined, bench stays neutral.
    const checkTurn = capture(makeBattle({ phase: "check", command: "play", actorIndex: 1 }));
    expect(checkTurn.calls).toEqual([
      { id: "fae", expression: "neutral" },
      { id: "maddie", expression: "determined" },
      { id: "sue", expression: "neutral" },
      { id: "jordan", expression: "neutral" },
    ]);

    // 3. Great result & soothed/reward victory: whole party beams happy.
    const greatHit = capture(makeBattle({ phase: "result", command: "play", lastGrade: "great" }));
    expect(greatHit.calls.every((call) => call.expression === "happy")).toBe(true);

    const victory = capture(makeBattle({ phase: "soothed", energy: 1 }));
    expect(victory.calls.every((call) => call.expression === "happy")).toBe(true);

    // 4. Together! ready & active: radiant -> happy across whole party.
    const readyBattle = makeBattle({ phase: "command", sparkle: 3 });
    const readyView: BattleView = {
      ...viewFor(readyBattle),
      sparkle: { count: 3, max: 3, ready: true },
    };
    const togetherReady = capture(readyBattle, 5, readyView);
    expect(togetherReady.items.every((item) => item.mood === "radiant")).toBe(true);
    expect(togetherReady.calls.every((call) => call.expression === "happy")).toBe(true);

    // 5. Burst damage (non-great) worries the whole party; low life reacts per character
    // (falling back to shared `energy <= 1` when `view` omits `partyVitals`).
    const burst = capture(makeBattle({ phase: "burstResult", lastGrade: "miss", energy: 4 }));
    expect(burst.items.every((item) => item.mood === "flustered")).toBe(true);
    expect(burst.calls.every((call) => call.expression === "worried")).toBe(true);

    const lowLife = capture(makeBattle({ phase: "command", energy: 1 }), 1);
    expect(lowLife.items.map((item) => `${item.id}:${item.mood}`)).toEqual([
      "fae:flustered",
      "maddie:cozy",
      "sue:cozy",
      "jordan:cozy",
    ]);
    expect(lowLife.calls).toEqual([
      { id: "fae", expression: "worried" },
      { id: "maddie", expression: "neutral" },
      { id: "sue", expression: "neutral" },
      { id: "jordan", expression: "neutral" },
    ]);

    const legacyLowLife = evaluateBattlePortraits({
      battle: makeBattle({ phase: "command", energy: 1 }),
      view: null,
      partyIds: ["maddie", "sue", "jordan"],
      partyCommands,
      energy: 1,
      resolveImage: resolveRealPortrait,
    });
    expect(legacyLowLife.every((item) => item.mood === "flustered")).toBe(true);

    // 6. Backwards-compatible 1-arg resolveImage callers remain valid.
    const legacyItems = evaluateBattlePortraits({
      battle: makeBattle({ phase: "command" }),
      view: viewFor(makeBattle({ phase: "command" })),
      partyIds: ["maddie"],
      partyCommands,
      energy: 5,
      resolveImage: (id: string) => resolveRealPortrait(id, "neutral"),
    });
    expect(legacyItems).toHaveLength(2);
    expect(legacyItems.every((item) => item.image !== null)).toBe(true);
  });

  it("forwards expressions via buildBattleHudView and wires joyful crowned bookmarks", () => {
    const battle = makeBattle({ phase: "command", actorIndex: 0 });
    const state = stateWithBattle(battle, ["maddie", "sue"]);
    const view = battleView(world, state);
    const seen: Array<{ speaker: string | null; expression: PortraitExpression | undefined }> = [];

    const hud = buildBattleHudView({
      world,
      state,
      battle: view,
      partyCommands,
      paused: false,
      canPeek: false,
      peekOpen: false,
      speakerPortrait: (speaker, expression) => {
        seen.push({ speaker, expression });
        return resolveRealPortrait(speaker, expression);
      },
    });

    expect(seen).toEqual([
      { speaker: "fae", expression: "determined" },
      { speaker: "maddie", expression: "neutral" },
      { speaker: "sue", expression: "neutral" },
    ]);
    expect(hud.portraits?.map((p) => p.image?.frame)).toEqual([
      resolveRealPortrait("fae", "determined")?.frame,
      resolveRealPortrait("maddie", "neutral")?.frame,
      resolveRealPortrait("sue", "neutral")?.frame,
    ]);

    const titleFlowSrc = readFileSync("src/shell/title-flow.ts", "utf8");
    expect(titleFlowSrc).toContain('summary.crown !== "none" ? "happy" : "neutral"');
    expect(titleFlowSrc).toContain("deps.speakerPortrait(id, expression)");
  });

  it("enforces strict line-count budgets on view-models.ts and src/ui/*.ts", () => {
    expect(lineCount("src/shell/view-models.ts")).toBeLessThan(580);
    expect(lineCount("src/ui/battle-portraits.ts")).toBeLessThan(160);
    for (const file of listTsFiles("src/ui")) {
      const lines = lineCount(file);
      expect(lines, `${file} must be strictly < 580 lines (got ${lines})`).toBeLessThan(580);
    }
  });
});

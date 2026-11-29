import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { loadContent } from "../../src/content/load";
import {
  battleView,
  createState,
  type Battle,
  type BattleMemberVitalsView,
  type BattleView,
  type PartyMember,
  type State,
} from "../../src/core";
import { hapticForTick } from "../../src/shell/feedback";
import { atlasImage, parseAtlasJson, type AtlasImage } from "../../src/ui/atlas";
import { describeBattlePartyCard } from "../../src/ui/battle-meters";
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

function walkTsFiles(dir: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walkTsFiles(full));
    else if (entry.name.endsWith(".ts")) out.push(full);
  }
  return out.sort();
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
    energy: 6,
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

function makeMemberVitals(
  id: string,
  name: string,
  life: number,
  lifeMax: number,
  active = false,
): BattleMemberVitalsView {
  return {
    id,
    name,
    level: 3,
    life,
    lifeMax,
    energy: 5,
    energyMax: 5,
    magic: 4,
    magicMax: 4,
    active,
    resting: life <= 0,
  };
}

function viewWithVitals(
  battle: Battle,
  partyVitals: BattleMemberVitalsView[],
  overrides: Partial<BattleView> = {},
): BattleView {
  const fixture = fixtures["plaza-party"];
  if (fixture === undefined) throw new Error("Missing plaza-party fixture");
  const base: State = {
    ...createState(world, fixture, 1),
    party: makeParty(["maddie", "sue", "jordan"]),
    battle,
  };
  const computed = battleView(world, base);
  if (computed === null) throw new Error("Expected BattleView");
  return { ...computed, partyVitals, ...overrides };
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

const mixedPartyVitals: BattleMemberVitalsView[] = [
  makeMemberVitals("fae", "Fae", 6, 6, true),
  makeMemberVitals("maddie", "Maddie", 1, 5, false),
  makeMemberVitals("sue", "Sue", 0, 6, false),
  makeMemberVitals("jordan", "Jordan", 8, 8, false),
];

describe("Milestone 328: Per-Character Health-Reactive Portraits & Ambush Haptics", () => {
  it("maps all 6 BattlePortraitMood values across all 5 canonical PortraitExpressions", () => {
    const expected: Record<BattlePortraitMood, PortraitExpression> = {
      cozy: "neutral",
      eager: "determined",
      cheering: "happy",
      radiant: "happy",
      flustered: "worried",
      startled: "surprised",
    };

    expect(battleMoodToExpression("startled")).toBe("surprised");

    const expressions = new Set<PortraitExpression>();
    for (const [mood, expr] of Object.entries(expected) as [
      BattlePortraitMood,
      PortraitExpression,
    ][]) {
      const actual = battleMoodToExpression(mood);
      expect(actual).toBe(expr);
      expressions.add(actual);
      for (const castId of ["fae", "maddie", "sue", "jordan"] as const) {
        expect(
          portraitsSheet.frames[`${castId}_${actual}`],
          `${castId}_${actual} frame in portraits.json`,
        ).toBeDefined();
      }
    }
    expect(expressions).toEqual(
      new Set<PortraitExpression>(["neutral", "determined", "happy", "worried", "surprised"]),
    );
  });

  it("evaluates per-member health independently and keeps resting allies flustered", () => {
    const seen: Array<{ id: string; expr: PortraitExpression | undefined }> = [];
    const cmdBattle = makeBattle({ phase: "command", actorIndex: 0, energy: 6 });
    const items = evaluateBattlePortraits({
      battle: cmdBattle,
      view: viewWithVitals(cmdBattle, mixedPartyVitals),
      partyIds: ["maddie", "sue", "jordan"],
      partyCommands,
      energy: 6,
      resolveImage: (id, expr) => {
        seen.push({ id, expr });
        return resolveRealPortrait(id, expr);
      },
    });

    expect(items.map((item) => `${item.id}:${item.mood}:${item.active}`)).toEqual([
      "fae:eager:true",
      "maddie:flustered:false",
      "sue:flustered:false",
      "jordan:cozy:false",
    ]);
    expect(seen).toEqual([
      { id: "fae", expr: "determined" },
      { id: "maddie", expr: "worried" },
      { id: "sue", expr: "worried" },
      { id: "jordan", expr: "neutral" },
    ]);

    // Resting teammates stay flustered even when Together! sparkle is ready.
    const radiantBattle = makeBattle({ phase: "command", actorIndex: 0, sparkle: 3, energy: 6 });
    const radiantItems = evaluateBattlePortraits({
      battle: radiantBattle,
      view: viewWithVitals(radiantBattle, mixedPartyVitals, {
        sparkle: { count: 3, max: 3, ready: true },
      }),
      partyIds: ["maddie", "sue", "jordan"],
      partyCommands,
      energy: 6,
      resolveImage: resolveRealPortrait,
    });
    expect(radiantItems.map((item) => `${item.id}:${item.mood}`)).toEqual([
      "fae:radiant",
      "maddie:radiant",
      "sue:flustered",
      "jordan:radiant",
    ]);

    // On victory (`soothed`), even resting teammates beam cheering!
    const victoryBattle = makeBattle({ phase: "soothed", energy: 6 });
    const victoryItems = evaluateBattlePortraits({
      battle: victoryBattle,
      view: viewWithVitals(victoryBattle, mixedPartyVitals),
      partyIds: ["maddie", "sue", "jordan"],
      partyCommands,
      energy: 6,
      resolveImage: resolveRealPortrait,
    });
    expect(victoryItems.every((item) => item.mood === "cheering")).toBe(true);
  });

  it("reacts to Enemy Ambush (startled), Sneak-Up (cheering), and lucky dodge (cheering)", () => {
    const enemyAmbush = makeBattle({ phase: "intro", ambush: "enemy", turn: 0, energy: 6 });
    const ambushCalls: Array<{ id: string; expr: PortraitExpression | undefined }> = [];
    const ambushItems = evaluateBattlePortraits({
      battle: enemyAmbush,
      view: viewWithVitals(enemyAmbush, mixedPartyVitals),
      partyIds: ["maddie", "sue", "jordan"],
      partyCommands,
      energy: 6,
      resolveImage: (id, expr) => {
        ambushCalls.push({ id, expr });
        return resolveRealPortrait(id, expr);
      },
    });
    expect(ambushItems.map((item) => `${item.id}:${item.mood}`)).toEqual([
      "fae:startled",
      "maddie:startled",
      "sue:flustered",
      "jordan:startled",
    ]);
    expect(ambushCalls).toEqual([
      { id: "fae", expr: "surprised" },
      { id: "maddie", expr: "surprised" },
      { id: "sue", expr: "worried" },
      { id: "jordan", expr: "surprised" },
    ]);

    // Player sneak-up Surprise Hit intro -> standing party cheers!
    const sneakIntro = makeBattle({ phase: "intro", ambush: "player", turn: 1, energy: 6 });
    const sneakItems = evaluateBattlePortraits({
      battle: sneakIntro,
      view: viewWithVitals(sneakIntro, mixedPartyVitals),
      partyIds: ["maddie", "sue", "jordan"],
      partyCommands,
      energy: 6,
      resolveImage: resolveRealPortrait,
    });
    expect(sneakItems.map((item) => `${item.id}:${item.mood}`)).toEqual([
      "fae:cheering",
      "maddie:cheering",
      "sue:flustered",
      "jordan:cheering",
    ]);

    // Lucky burst dodge (`burstResult` + `lastGrade: "great"`) -> standing party cheers!
    const luckyDodge = makeBattle({ phase: "burstResult", lastGrade: "great", energy: 6 });
    const dodgeItems = evaluateBattlePortraits({
      battle: luckyDodge,
      view: viewWithVitals(luckyDodge, mixedPartyVitals),
      partyIds: ["maddie", "sue", "jordan"],
      partyCommands,
      energy: 6,
      resolveImage: resolveRealPortrait,
    });
    expect(dodgeItems.map((item) => `${item.id}:${item.mood}`)).toEqual([
      "fae:cheering",
      "maddie:cheering",
      "sue:flustered",
      "jordan:cheering",
    ]);

    // `burstResult` with `lastGrade: null` does not spuriously fluster full-HP members.
    const neutralBurst = makeBattle({ phase: "burstResult", lastGrade: null, energy: 6 });
    const neutralBurstItems = evaluateBattlePortraits({
      battle: neutralBurst,
      view: viewWithVitals(neutralBurst, mixedPartyVitals),
      partyIds: ["maddie", "sue", "jordan"],
      partyCommands,
      energy: 6,
      resolveImage: resolveRealPortrait,
    });
    expect(neutralBurstItems.map((item) => `${item.id}:${item.mood}`)).toEqual([
      "fae:cozy",
      "maddie:flustered",
      "sue:flustered",
      "jordan:cozy",
    ]);
  });

  it("exposes surprised aria label & startled CSS with reduced-motion parity and no hover", () => {
    const card = describeBattlePartyCard(
      { name: "Fae", mood: "startled" },
      makeMemberVitals("fae", "Fae", 6, 6, false),
    );
    expect(card.ariaLabel).toBe("Fae: surprised, HP 6/6, EN 5/5, MP 4/4");
    expect(describeBattlePartyCard({ name: "Fae", mood: "startled" }).ariaLabel).toBe(
      "Fae: surprised",
    );

    const css = readFileSync("src/ui/battle-party-hud.css", "utf8");
    expect(css).toContain('.battle-portrait[data-mood="startled"]');
    expect(css).toContain(".battle-portrait-icon-startled");
    expect(css).toContain("@keyframes battle-portrait-startled");
    expect(css).not.toContain(":hover");
    const reducedCount = (css.match(/\[data-mood="startled"\] \.battle-portrait-ring/g) ?? [])
      .length;
    expect(reducedCount).toBeGreaterThanOrEqual(3);
  });

  it("fires celebrate haptic on Sneak-Up and medium haptic on Enemy Ambush battle entry", () => {
    const sneakBattle = makeBattle({ phase: "intro", ambush: "player", turn: 1 });
    const enemyBattle = makeBattle({ phase: "intro", ambush: "enemy", turn: 0 });
    const normalBattle = makeBattle({ phase: "intro", turn: 1 });

    expect(hapticForTick({ battle: null }, { battle: sneakBattle }, ["battle-great"])).toBe(
      "celebrate",
    );
    expect(hapticForTick({ battle: null }, { battle: enemyBattle }, ["battle-miss"])).toBe(
      "medium",
    );
    expect(hapticForTick({ battle: null }, { battle: normalBattle }, [])).toBeNull();

    // Entry ambush haptics fire only on the null -> battle entry tick.
    expect(
      hapticForTick({ battle: sneakBattle }, { battle: { ...sneakBattle, phaseTicks: 1 } }, []),
    ).toBeNull();
    expect(
      hapticForTick({ battle: enemyBattle }, { battle: { ...enemyBattle, phaseTicks: 1 } }, []),
    ).toBeNull();
  });

  it("enforces strict line-count budgets across feedback.ts, src/ui/*.ts, and src/**/*.ts", () => {
    expect(lineCount("src/shell/feedback.ts")).toBeLessThan(520);
    expect(lineCount("src/ui/battle-portraits.ts")).toBeLessThan(160);
    expect(lineCount("src/ui/battle-meters.ts")).toBeLessThan(550);

    for (const file of walkTsFiles("src/ui")) {
      const lines = lineCount(file);
      expect(lines, `${file} must be < 560 lines (got ${lines})`).toBeLessThan(560);
    }

    for (const file of walkTsFiles("src")) {
      if (file.endsWith("types.ts")) continue;
      const lines = lineCount(file);
      expect(lines, `${file} must be <= 700 lines (got ${lines})`).toBeLessThanOrEqual(700);
    }
  });
});

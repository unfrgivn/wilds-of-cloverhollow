import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  loadContent,
  parseBattleContent,
  parseLevels,
  parseTreats,
  storyTagErrors,
} from "../../src/content/load";
import {
  PLAIN_SNACK_STAMINA,
  addTreat,
  battleCommands,
  battleMemberVitals,
  battleRosterIds,
  battleView,
  blankInput,
  carriedTreats,
  castOverworldRecover,
  createCheck,
  createState,
  currentEnergy,
  currentLife,
  currentMagic,
  currentMemberVitals,
  findRestSpot,
  magicPoolForLevel,
  maxEnergy,
  maxLife,
  maxMagic,
  maxMemberVitals,
  parseSave,
  partyVitalsSnapshot,
  recoverAllHealAmount,
  recoverAllMagicCost,
  recoverHealAmount,
  recoverHealAmountForMember,
  recoverMagicCost,
  respawnAtSafeSpot,
  REST_SPOTS,
  restoreFullVitals,
  serializeSave,
  shareAllAmount,
  spawnParty,
  stableHash,
  startBattle,
  startEncoreBattle,
  step,
  treatMagicValue,
  treatStaminaValue,
  useOverworldSnack,
  useOverworldTreat,
  vitalCapsForMember,
  withMemberVitals,
  withPartyVitals,
  withVitals,
  type Battle,
  type State,
} from "../../src/core";
import {
  buildBattleHudView,
  buildCommandMenuView,
  buildJournalView,
  buildOverworldVitalsView,
} from "../../src/shell/view-models";
import {
  formatRecoverStatus,
  formatSnackStatus,
  formatTreatStatus,
} from "../../src/shell/vitals-flow";
import {
  battleCommandPreview,
  classifyBattlePopup,
  type BattlePopupSnapshot,
} from "../../src/ui/battle";

const content = loadContent();
const { world } = content;
const none = blankInput();

function fixtureOf(name: string) {
  const fixture = content.fixtures[name];
  if (fixture === undefined) throw new Error(`missing fixture ${name}`);
  return fixture;
}

function xpForLevel(level: number): number {
  return world.levels.thresholds[level - 1] ?? 0;
}

function press(state: State, key: "confirm" | "cancel" = "confirm") {
  const down = step(world, state, { ...none, [key]: true });
  const up = step(world, down.state, none);
  return { state: up.state, events: [...down.events, ...up.events] };
}

function makeBattleState(
  stateOverrides: Partial<State> = {},
  battleOverrides: Partial<Battle> = {},
  critterId = "fountain-frog",
  party: string[] = ["maddie", "sue"],
): State {
  const base = createState(world, { area: "plaza", spawn: "fountain", seed: 1, party });
  const critter = world.critters[critterId];
  if (critter === undefined) throw new Error(`missing critter ${critterId}`);
  const merged = { ...base, ...stateOverrides };
  const battle: Battle = {
    critterId: critter.id,
    den: null,
    entry: { ...merged.player },
    phase: "command",
    message: critter.lines.command,
    revealed: critter.lines.command.length,
    selected: 0,
    command: null,
    energy: currentLife(world, merged),
    calm: 0,
    rest: {},
    check: null,
    lastGrade: null,
    feelings: [],
    answered: false,
    lanternPeek: false,
    turn: 1,
    actorIndex: 0,
    windUp: null,
    rewardSticker: null,
    phaseTicks: 0,
    ...battleOverrides,
  };
  return { ...merged, battle };
}

describe("RPG vitals scaling and omit-when-full invariants", () => {
  it("computes maxLife, maxMagic, and recoverHealAmount across levels", () => {
    const expected: readonly [
      level: number,
      life: number,
      magic: number,
      recoverHeal: number,
    ][] = [
      [1, 5, 4, 3],
      [3, 5, 5, 3],
      [4, 6, 5, 3],
      [5, 6, 6, 4],
      [7, 7, 7, 4],
      [9, 7, 8, 5],
      [10, 8, 8, 5],
    ];
    for (const [level, life, magic, recoverHeal] of expected) {
      const state = { xp: xpForLevel(level) };
      expect(maxLife(world, state), `Lv ${level} life`).toBe(life);
      expect(maxMagic(world, state), `Lv ${level} magic`).toBe(magic);
      expect(magicPoolForLevel(world.levels, level), `Lv ${level} mp pool`).toBe(magic);
      expect(recoverHealAmount(world, state), `Lv ${level} recover`).toBe(recoverHeal);
    }
    expect(recoverMagicCost(world)).toBe(2);
    expect(world.battle.commands.snack.magic).toBe(1);
    expect(world.treats.map((item) => [item.id, treatMagicValue(item)])).toEqual([
      ["orchard-apple", 1],
      ["fish-cracker", 1],
      ["berry-cone", 2],
      ["cocoa-sundae", 2],
      ["sea-salt-taffy", 1],
      ["maple-brittle", 2],
      ["sunberry-nectar", 4],
    ]);
  });

  it("omits life and magic keys when full and keeps fresh stableHash identical", () => {
    const fresh = createState(world, fixtureOf("new-game"), 1);
    expect("life" in fresh).toBe(false);
    expect("magic" in fresh).toBe(false);
    expect(currentLife(world, fresh)).toBe(5);
    expect(currentMagic(world, fresh)).toBe(4);

    const damaged = withVitals(world, fresh, { life: 2, magic: 1 });
    expect(damaged.life).toBe(2);
    expect(damaged.magic).toBe(1);

    const topped = withVitals(world, damaged, { life: 99, magic: 99 });
    expect("life" in topped).toBe(false);
    expect("magic" in topped).toBe(false);
    expect(stableHash(topped)).toBe(stableHash(fresh));

    const restored = restoreFullVitals(damaged);
    expect("life" in restored).toBe(false);
    expect("magic" in restored).toBe(false);
    expect(stableHash(restored)).toBe(stableHash(fresh));
    expect(restoreFullVitals(fresh)).toBe(fresh);
  });

  it("round-trips damaged and full vitals in Save v10 and rejects invalid values", () => {
    const fresh = createState(world, fixtureOf("new-game"), 1);
    const damaged = withVitals(world, fresh, { life: 3, magic: 1 });
    const parsedDamaged = parseSave(serializeSave(damaged), fresh);
    expect(parsedDamaged).not.toBeNull();
    expect(parsedDamaged?.life).toBe(3);
    expect(parsedDamaged?.magic).toBe(1);
    expect(stableHash(parsedDamaged)).toBe(stableHash(damaged));

    const parsedFull = parseSave(serializeSave(fresh), fresh);
    expect(parsedFull).not.toBeNull();
    expect("life" in (parsedFull ?? {})).toBe(false);
    expect("magic" in (parsedFull ?? {})).toBe(false);
    expect(stableHash(parsedFull)).toBe(stableHash(fresh));

    const invalidCases = [
      { life: -1 },
      { life: 100 },
      { life: 2.5 },
      { life: "3" },
      { magic: -1 },
      { magic: 100 },
      { magic: 1.5 },
      { magic: null },
    ];
    for (const patch of invalidCases) {
      const json = JSON.stringify({ version: 10, state: { ...fresh, ...patch } });
      expect(parseSave(json, fresh), JSON.stringify(patch)).toBeNull();
    }
  });

  it("validates battle, levels, treats, and heal tags in content parsers", () => {
    const rawBattle: unknown = JSON.parse(readFileSync("content/battle.json", "utf8"));
    const parsedBattle = parseBattleContent(rawBattle, "content/battle.json");
    expect(parsedBattle.commands.recover.magicCost).toBe(2);
    expect(parsedBattle.commands.snack.magic).toBe(1);

    expect(() =>
      parseBattleContent(
        {
          ...parsedBattle,
          commands: {
            ...parsedBattle.commands,
            recover: { ...parsedBattle.commands.recover, magicCost: -1 },
          },
        },
        "battle.json",
      ),
    ).toThrow(/magicCost/);
    expect(() =>
      parseBattleContent(
        {
          ...parsedBattle,
          commands: {
            ...parsedBattle.commands,
            snack: { ...parsedBattle.commands.snack, magic: -1 },
          },
        },
        "battle.json",
      ),
    ).toThrow(/snack\.magic/);

    const rawLevels: unknown = JSON.parse(readFileSync("content/levels.json", "utf8"));
    const parsedLevels = parseLevels(rawLevels, "content/levels.json");
    expect(parsedLevels.stats.mpBase).toBe(4);
    expect(parsedLevels.stats.mpEvery).toBe(2);
    expect(() =>
      parseLevels(
        { ...parsedLevels, stats: { ...parsedLevels.stats, mpBase: 0 } },
        "levels.json",
      ),
    ).toThrow(/mpBase/);
    expect(() =>
      parseLevels(
        { ...parsedLevels, stats: { ...parsedLevels.stats, mpEvery: 0 } },
        "levels.json",
      ),
    ).toThrow(/mpEvery/);

    const firstTreat = world.treats[0];
    if (firstTreat === undefined) throw new Error("missing first treat");
    expect(() =>
      parseTreats(
        { treats: [{ ...firstTreat, magic: -1 }] },
        "treats.json",
        world.critters,
      ),
    ).toThrow(/magic/);

    expect(storyTagErrors(["heal: full"], world.areas)).toEqual([]);
    expect(storyTagErrors(["heal: half"], world.areas)).toEqual(['invalid heal tag "heal: half"']);
  });
});

describe("battle vitals, Recover/Breathe, treats, and exits", () => {
  it("starts battle with persistent life, uses maxLife as energyMax, carries damage out", () => {
    const base = createState(world, fixtureOf("plaza"));
    const lv4Damaged = withVitals(world, { ...base, xp: xpForLevel(4) }, { life: 3, magic: 2 });
    const frog = world.critters["fountain-frog"];
    if (frog === undefined) throw new Error("missing fountain-frog");
    const battle = startBattle(world, lv4Damaged, frog);
    expect(battle.energy).toBe(3);

    const view = battleView(world, { ...lv4Damaged, battle });
    expect(view?.energy).toBe(3);
    expect(view?.energyMax).toBe(6);
    expect(view?.magic).toBe(2);
    expect(view?.magicMax).toBe(5);

    // Victory without leveling up persists remaining energy into state.life.
    const atReward = makeBattleState(
      { xp: xpForLevel(4) + 5, life: 3, magic: 2 },
      { phase: "reward", message: "Done!", revealed: 5, energy: 2, calm: 100 },
    );
    const afterWin = press(atReward).state;
    expect(afterWin.battle).toBeNull();
    expect(afterWin.life).toBe(2);
    expect(afterWin.magic).toBe(2);

    // Run persists remaining energy into state.life too.
    const atRun = makeBattleState(
      { xp: xpForLevel(4), life: 4, magic: 3 },
      { phase: "run", message: "Stepped back!", revealed: 13, energy: 2 },
    );
    const afterRun = press(atRun).state;
    expect(afterRun.battle).toBeNull();
    expect(afterRun.life).toBe(2);
    expect(afterRun.magic).toBe(3);
  });

  it("spends 2 MP on Recover and scales heal with level (Lv 1: +3, Lv 5: +4)", () => {
    const lv1 = makeBattleState({ life: 1 }, { selected: 1, energy: 1 });
    expect(battleCommands(world, lv1)[1]).toMatchObject({
      id: "recover",
      label: "Recover",
      detail: "+3 · 2 MP",
      disabled: false,
    });
    // Multi-member party opens allyTarget defaulting to lowest HP ratio (Fae: 1/5).
    const afterLv1 = press(press(lv1).state).state;
    expect(afterLv1.battle?.energy).toBe(4);
    expect(afterLv1.magic).toBe(2);

    const lv5 = makeBattleState(
      { xp: xpForLevel(5), life: 1, magic: 4 },
      { selected: 1, energy: 1 },
    );
    expect(battleCommands(world, lv5)[1]).toMatchObject({
      id: "recover",
      label: "Recover",
      detail: "+4 · 2 MP",
      disabled: false,
    });
    const afterLv5 = press(press(lv5).state).state;
    expect(afterLv5.battle?.energy).toBe(5);
    expect(afterLv5.magic).toBe(2);
  });

  it("switches Recover to Breathe when MP < 2, restoring +1 MP, +2 EN and clearing rest", () => {
    const lowMpBase = makeBattleState(
      {},
      { actorIndex: 1, selected: 1, energy: 2, rest: { cast: 2, play: 2 } },
    );
    const lowMp = withMemberVitals(world, lowMpBase, "sue", { energy: 1, magic: 1 });
    const slot = battleCommands(world, lowMp)[1];
    if (slot === undefined) throw new Error("missing recover slot");
    expect(slot).toMatchObject({
      id: "recover",
      label: "Breathe",
      detail: "+1 MP · +2 EN",
      disabled: false,
    });
    expect(
      battleCommandPreview(slot, "Fizzy Frog", null),
    ).toBe("Take a slow breath to restore 1 MP and ready your move.");
    expect(
      battleCommandPreview(
        { id: "recover", label: "Recover", detail: "+3 · 2 MP", disabled: false, feeling: null },
        "Fizzy Frog",
        null,
      ),
    ).toBe("Cast Recover (2 MP) to restore 3 leaves and ready your move.");

    // Breathe bypasses allyTarget even with multiple party members!
    const after = press(lowMp).state;
    expect(after.battle?.phase).toBe("result");
    expect(after.battle?.allyTarget).toBeUndefined();
    expect(after.battle?.energy).toBe(2);
    expect(after.battle?.partyVitals?.sue).toEqual({ life: 5, energy: 3, magic: 2 });
    expect(after.battle?.rest).toEqual({ play: 1 });
    expect(after.battle?.message).toContain("Sue");
    expect(after.battle?.message).toContain("+1 MP");
    expect(after.battle?.message).toContain("+2 Energy");
  });

  it("restores Life, Energy, and Magic for Plain Snack and Specialty Treats in battle", () => {
    const withSnack = makeBattleState(
      { snacks: 2, energy: 1, magic: 1 },
      { selected: 2, energy: 2 },
    );
    const snackTargeting = press(withSnack).state;
    expect(snackTargeting.battle?.allyTarget).toEqual({ action: "snack", selected: 0 });
    const afterSnack = press(snackTargeting).state;
    expect(afterSnack.snacks).toBe(1);
    expect(afterSnack.battle?.energy).toBe(4);
    expect(afterSnack.battle?.partyVitals?.fae).toEqual({ life: 4, energy: 3, magic: 2 });
    expect(afterSnack.magic).toBe(2);

    const withTreat = makeBattleState(
      { snacks: 1, treats: { "berry-cone": 1 }, energy: 1, magic: 1, xp: xpForLevel(4) },
      { selected: 2, energy: 2 },
    );
    const opened = press(withTreat).state;
    const tray = battleView(world, opened)?.treatTray;
    expect(tray?.items[0]?.description).toBe("+2 leaves, +1 MP, +5 calm");
    expect(tray?.items[1]?.description).toBe("+3 leaves, +2 MP, +20 calm");

    const treatTargeting = step(world, opened, { ...none, choose: 1 }).state;
    expect(treatTargeting.battle?.allyTarget).toEqual({
      action: { treatId: "berry-cone" },
      selected: 0,
    });
    const afterTreat = press(treatTargeting).state;
    expect(afterTreat.treats).toBeUndefined();
    expect(afterTreat.battle?.energy).toBe(5);
    expect(afterTreat.battle?.partyVitals?.fae).toEqual({ life: 5, energy: 4, magic: 3 });
    expect(afterTreat.magic).toBe(3);
  });

  it("restores full Life & Magic on Fae level-up, fainting, and respawnAtSafeSpot", () => {
    // Lv 1 -> Lv 2 via battle reward (20 XP threshold): damaged vitals restore to full!
    const almostLv2 = makeBattleState(
      { xp: 10, life: 2, magic: 1 },
      { phase: "reward", message: "Yay!", revealed: 4, energy: 2, calm: 100 },
    );
    const { state: leveled, events } = press(almostLv2);
    expect(events.some((event) => event.type === "level-up" && event.member === "fae")).toBe(true);
    expect(leveled.battle).toBeNull();
    expect("life" in leveled).toBe(false);
    expect("magic" in leveled).toBe(false);
    expect(currentLife(world, leveled)).toBe(maxLife(world, leveled));
    expect(currentMagic(world, leveled)).toBe(maxMagic(world, leveled));

    // Fainting (`rest` confirm) restores full vitals.
    const fainted = makeBattleState(
      { life: 0, magic: 0 },
      { phase: "rest", message: "Need a nap!", revealed: 11, energy: 0 },
    );
    const afterRest = press(fainted).state;
    expect(afterRest.battle).toBeNull();
    expect("life" in afterRest).toBe(false);
    expect("magic" in afterRest).toBe(false);

    // respawnAtSafeSpot restores full vitals.
    const damagedOverworld = withVitals(world, createState(world, fixtureOf("plaza")), {
      life: 1,
      magic: 0,
    });
    const respawned = respawnAtSafeSpot(world, damagedOverworld);
    expect("life" in respawned).toBe(false);
    expect("magic" in respawned).toBe(false);
  });
});

describe("overworld rest spots and camp vitals reducers", () => {
  it("restores full vitals on rest spot confirm with rest-heal event; no-op when full", () => {
    const spot = REST_SPOTS.find((item) => item.id === "plaza-sw-bench");
    if (spot === undefined) throw new Error("missing plaza-sw-bench");
    const base = createState(world, { area: "plaza", spawn: "fountain", seed: 1, party: [] });
    const atBench: State = {
      ...base,
      player: { x: spot.x, y: spot.y },
      facing: "down",
    };
    expect(findRestSpot(world, atBench)?.id).toBe("plaza-sw-bench");

    // Full vitals: confirm emits no rest-heal and keeps vitals omitted.
    const fullPress = press(atBench);
    expect(fullPress.events.some((event) => event.type === "rest-heal")).toBe(false);
    expect("life" in fullPress.state).toBe(false);
    expect("magic" in fullPress.state).toBe(false);

    // Damaged vitals: confirm restores full Life & Magic and emits rest-heal.
    const damaged = withVitals(world, atBench, { life: 2, magic: 1 });
    const healedPress = press(damaged);
    expect(healedPress.events).toContainEqual({
      type: "rest-heal",
      spotId: "plaza-sw-bench",
      restoredLife: 3,
      restoredMagic: 3,
    });
    expect("life" in healedPress.state).toBe(false);
    expect("magic" in healedPress.state).toBe(false);
  });

  it("supports castOverworldRecover, useOverworldSnack, and useOverworldTreat with guards", () => {
    const base = createState(world, fixtureOf("plaza"));
    const inBattle = makeBattleState({ life: 2, magic: 2 });

    // Rejects full vitals or in-battle.
    expect(castOverworldRecover(world, base)).toBeNull();
    expect(castOverworldRecover(world, inBattle)).toBeNull();
    expect(useOverworldSnack(world, base)).toBeNull();
    expect(useOverworldSnack(world, inBattle)).toBeNull();

    // castOverworldRecover: rejects low MP, heals and spends MP when valid.
    const lowMp = withVitals(world, base, { life: 2, magic: 1 });
    expect(castOverworldRecover(world, lowMp)).toBeNull();

    const hurt = withVitals(world, base, { life: 1, magic: 4 });
    const recovered = castOverworldRecover(world, hurt);
    expect(recovered).not.toBeNull();
    expect(recovered?.healedLife).toBe(3);
    expect(recovered?.spentMagic).toBe(2);
    expect(recovered?.state.life).toBe(4);
    expect(recovered?.state.magic).toBe(2);

    // Clamps overheal to maxLife and omits life when topped off.
    const topHeal = castOverworldRecover(world, recovered!.state);
    expect(topHeal?.healedLife).toBe(1);
    expect(topHeal?.spentMagic).toBe(2);
    expect("life" in topHeal!.state).toBe(false);
    expect(topHeal?.state.magic).toBe(0);

    // useOverworldSnack: rejects when snacks === 0, works when only MP is low.
    expect(useOverworldSnack(world, { ...topHeal!.state, snacks: 0 })).toBeNull();
    const mpSnack = useOverworldSnack(world, { ...topHeal!.state, snacks: 2 });
    expect(mpSnack?.healedLife).toBe(0);
    expect(mpSnack?.restoredMagic).toBe(1);
    expect(mpSnack?.state.snacks).toBe(1);
    expect(mpSnack?.state.magic).toBe(1);

    // useOverworldTreat: heals both, cleans up empty treats map, rejects unknown/missing/full.
    const withSunberry = addTreat(
      withVitals(world, base, { life: 1, magic: 0 }),
      "sunberry-nectar",
      1,
    );
    expect(useOverworldTreat(world, withSunberry, "missing-treat")).toBeNull();
    const fullWithSunberry = addTreat(base, "sunberry-nectar", 1);
    expect(useOverworldTreat(world, fullWithSunberry, "sunberry-nectar")).toBeNull();
    expect(useOverworldTreat(world, inBattle, "sunberry-nectar")).toBeNull();

    const treated = useOverworldTreat(world, withSunberry, "sunberry-nectar");
    expect(treated).not.toBeNull();
    expect(treated?.treatName).toBe("Golden Sunberry");
    expect(treated?.healedLife).toBe(4);
    expect(treated?.restoredMagic).toBe(4);
    expect("treats" in treated!.state).toBe(false);
    expect("life" in treated!.state).toBe(false);
    expect("magic" in treated!.state).toBe(false);
  });
});

describe("Phase 2 UI view models, MP popups, carriedTreats, and camp status copy", () => {
  it("projects buildOverworldVitalsView across areas, transitions, and levels", () => {
    const plaza = withVitals(
      world,
      { ...createState(world, fixtureOf("plaza")), xp: xpForLevel(4) },
      { life: 3, energy: 4, magic: 2 },
    );
    expect(buildOverworldVitalsView({ world, state: plaza, overworldFree: true })).toEqual({
      visible: true,
      level: 4,
      life: 3,
      lifeMax: 6,
      energy: 4,
      energyMax: 6,
      magic: 2,
      magicMax: 5,
    });
    expect(buildOverworldVitalsView({ world, state: plaza, overworldFree: false }).visible).toBe(
      false,
    );
    expect(
      buildOverworldVitalsView({
        world,
        state: { ...plaza, area: "harness" },
        overworldFree: true,
      }).visible,
    ).toBe(false);
    expect(
      buildOverworldVitalsView({
        world,
        state: {
          ...plaza,
          transition: { target: { area: "park", spawn: "east" }, phase: "out", elapsed: 0 },
        },
        overworldFree: true,
      }).visible,
    ).toBe(false);
  });

  it("classifies positive MP gain as a lavender magic battle popup and ignores spends", () => {
    const base: BattlePopupSnapshot = {
      battleKey: "fountain-frog",
      calm: 10,
      energy: 3,
      magic: 1,
      poppedCount: 0,
      message: "Fae takes a breath!",
      tick: 50,
    };
    expect(classifyBattlePopup(base, { ...base, magic: 2, tick: 51 })).toEqual([
      { kind: "magic", text: "+1 MP ★", side: "fae" },
    ]);
    expect(classifyBattlePopup(base, { ...base, energy: 5, magic: 3, tick: 51 })).toEqual([
      { kind: "energy", text: "+2 ⚡", side: "fae" },
      { kind: "magic", text: "+2 MP ★", side: "fae" },
    ]);
    // Spending MP spawns no magic popup.
    expect(classifyBattlePopup({ ...base, magic: 4 }, { ...base, magic: 2, tick: 51 })).toEqual([]);
    // Missing magic or tick rewind spawns no popup.
    expect(classifyBattlePopup({ ...base, magic: undefined }, { ...base, magic: 2, tick: 51 }))
      .toEqual([]);
    expect(classifyBattlePopup(base, { ...base, magic: 3, tick: 40 })).toEqual([]);
  });

  it("passes magic through buildBattleHudView and vitals through buildJournalView", () => {
    const battleState = makeBattleState({ xp: xpForLevel(5), life: 4, magic: 2 }, { energy: 4 });
    const bv = battleView(world, battleState);
    const hud = buildBattleHudView({
      world,
      state: battleState,
      battle: bv,
      partyCommands: { maddie: "play", sue: "cast", jordan: "juggle" },
      paused: false,
      canPeek: false,
      peekOpen: false,
      speakerPortrait: () => null,
    });
    expect(hud.magic).toBe(2);
    expect(hud.magicMax).toBe(6);
    expect(hud.partyVitals).toHaveLength(3);
    expect(hud.partyVitals?.[0]).toMatchObject({
      id: "fae",
      name: "Fae",
      life: 4,
      lifeMax: 6,
      energy: 6,
      energyMax: 6,
      magic: 2,
      magicMax: 6,
      active: true,
      resting: false,
    });
    expect(hud.popupSnapshot?.magic).toBe(2);

    const targetingState = press({
      ...battleState,
      battle: { ...battleState.battle!, selected: 1 },
    }).state;
    const cmdMenu = buildCommandMenuView(
      targetingState,
      battleView(world, targetingState),
      () => null,
    );
    expect(cmdMenu.allyTargetTray?.map((item) => item.id)).toEqual([
      "fae",
      "sue",
      "maddie",
      "all",
      "back",
    ]);
    expect(cmdMenu.allyTargetTray?.find((item) => item.id === "all")?.disabled).toBe(true);

    const openJournalState = withPartyVitals(
      world,
      addTreat(
        {
          ...createState(world, {
            area: "plaza",
            spawn: "fountain",
            seed: 1,
            party: ["maddie", "pond-pup"],
          }),
          xp: xpForLevel(5),
          journalOpen: true,
        },
        "berry-cone",
        2,
      ),
      { fae: { life: 3, energy: 4, magic: 2 }, maddie: { life: 2, energy: 5, magic: 1 } },
    );
    expect(carriedTreats(world, openJournalState)).toEqual([
      { id: "berry-cone", name: "Berry Swirl Cone", count: 2, energy: 3, stamina: 3, magic: 2 },
    ]);

    const journal = buildJournalView({
      world,
      state: openJournalState,
      notes: [],
      mapCentres: {},
      art: { stickerArt: () => null, prizeArt: () => null, fishArt: () => null },
      muted: false,
      level: 1,
      musicMuted: false,
      musicLevel: 1,
      ambienceMuted: false,
      nowPlaying: "",
      gentleTiming: false,
      keyHints: true,
      textSpeed: "cozy",
      reducedMotion: false,
      hasLantern: false,
      hasFlute: false,
      hasLasso: false,
    });
    expect(journal.vitals).toEqual({
      life: 3,
      lifeMax: 6,
      energy: 4,
      energyMax: 6,
      magic: 2,
      magicMax: 6,
      members: [
        {
          id: "fae",
          name: "Fae",
          level: 5,
          life: 3,
          lifeMax: 6,
          energy: 4,
          energyMax: 6,
          magic: 2,
          magicMax: 6,
        },
        {
          id: "maddie",
          name: "Maddie",
          level: 1,
          life: 2,
          lifeMax: 4,
          energy: 5,
          energyMax: 6,
          magic: 1,
          magicMax: 2,
        },
      ],
      recoverHeal: 4,
      recoverCost: 2,
      recoverAllHeal: 3,
      recoverAllCost: 3,
      snackLife: 2,
      snackEnergy: 2,
      snackMagic: 1,
    });
    expect(journal.members.find((m) => m.id === "fae")?.vitals).toEqual({
      life: 3,
      lifeMax: 6,
      energy: 4,
      energyMax: 6,
      magic: 2,
      magicMax: 6,
    });
    expect(journal.members.find((m) => m.id === "maddie")?.vitals).toEqual({
      life: 2,
      lifeMax: 4,
      energy: 5,
      energyMax: 6,
      magic: 1,
      magicMax: 2,
    });
    expect(journal.members.find((m) => m.id === "pond-pup")?.vitals).toBeUndefined();
    expect(journal.treats).toEqual([
      { id: "berry-cone", name: "Berry Swirl Cone", count: 2, energy: 3, stamina: 3, magic: 2 },
    ]);
  });

  it("formats concise Journal camp status strings cleanly for individual and all targets", () => {
    expect(formatRecoverStatus(3)).toBe("Recovered +3 leaves!");
    expect(formatRecoverStatus(1)).toBe("Recovered +1 leaf!");
    expect(formatRecoverStatus(3, "Maddie")).toBe("Recovered Maddie: +3 leaves!");
    expect(formatRecoverStatus(6, "all", 2)).toBe("Recovered everyone: +2 leaves each!");
    expect(formatSnackStatus(2, 2, 1)).toBe("Ate a snack: +2 leaves, +2 EN, +1 MP!");
    expect(formatSnackStatus(0, 0, 1)).toBe("Ate a snack: +1 MP!");
    expect(formatSnackStatus(2, 2, 1, "Sue")).toBe("Gave Sue a snack: +2 leaves, +2 EN, +1 MP!");
    expect(
      formatSnackStatus(3, 3, 3, "all", { life: 1, energy: 1, magic: 1 }),
    ).toBe("Shared a snack with everyone: +1 leaf, +1 EN, +1 MP each!");
    expect(formatTreatStatus("Berry Swirl Cone", 3, 3, 2)).toBe(
      "Enjoyed Berry Swirl Cone: +3 leaves, +3 EN, +2 MP!",
    );
    expect(
      formatTreatStatus("Orchard Apple", 3, 3, 3, "all", { life: 1, energy: 1, magic: 1 }),
    ).toBe("Shared Orchard Apple with everyone: +1 leaf, +1 EN, +1 MP each!");
  });
});

describe("Phase 1: per-character Health/Energy/Magic curves, storage, save v11, and doors", () => {
  it("computes per-character vital curves for Fae, Maddie, Sue, Jordan, and fallback", () => {
    expect(vitalCapsForMember(world.levels, "fae", 1)).toEqual({
      lifeMax: 5, energyMax: 5, magicMax: 4,
    });
    expect(vitalCapsForMember(world.levels, "maddie", 1)).toEqual({
      lifeMax: 4, energyMax: 6, magicMax: 2,
    });
    expect(vitalCapsForMember(world.levels, "sue", 1)).toEqual({
      lifeMax: 5, energyMax: 4, magicMax: 5,
    });
    expect(vitalCapsForMember(world.levels, "jordan", 1)).toEqual({
      lifeMax: 6, energyMax: 6, magicMax: 3,
    });
    // Check level 7 scaling for all 4 characters.
    expect(vitalCapsForMember(world.levels, "fae", 7)).toEqual({
      lifeMax: 7, energyMax: 7, magicMax: 7,
    });
    expect(vitalCapsForMember(world.levels, "maddie", 7)).toEqual({
      lifeMax: 6, energyMax: 9, magicMax: 3,
    });
    expect(vitalCapsForMember(world.levels, "sue", 7)).toEqual({
      lifeMax: 7, energyMax: 6, magicMax: 8,
    });
    expect(vitalCapsForMember(world.levels, "jordan", 7)).toEqual({
      lifeMax: 9, energyMax: 8, magicMax: 5,
    });
    // Minimal synthetic LevelContent without energyBase/energyEvery/members falls back safely.
    const minimal = {
      thresholds: [0],
      stats: {
        lifeBase: 5,
        lifeEvery: 3,
        guardEvery: 5,
        commands: { soothe: { powerBase: 20, powerPerLevel: 2, magicBase: 1, magicPerLevel: 4 } },
      },
      critters: {},
    };
    expect(vitalCapsForMember(minimal, "maddie", 4)).toEqual({
      lifeMax: 6, energyMax: 6, magicMax: 5,
    });
    expect(PLAIN_SNACK_STAMINA).toBe(2);
    expect(treatStaminaValue({ energy: 1 })).toBe(2);
    expect(treatStaminaValue({ energy: 4 })).toBe(4);
    expect(treatStaminaValue({ energy: 2, stamina: 5 })).toBe(5);
    expect(recoverAllMagicCost(world)).toBe(3);
    expect(recoverAllHealAmount(3)).toBe(2);
    expect(recoverAllHealAmount(4)).toBe(3);
    expect(shareAllAmount(0)).toBe(0);
    expect(shareAllAmount(1)).toBe(1);
    expect(shareAllAmount(3)).toBe(2);
    expect(shareAllAmount(4)).toBe(2);
  });

  it("stores per-character vitals omit-when-full, skips flute friends, validates Save v11", () => {
    const base = createState(world, {
      area: "plaza",
      spawn: "fountain",
      seed: 1,
      party: ["sue", "jordan", "maddie", "pond-pup"],
    });
    expect(battleRosterIds(world, base)).toEqual(["fae", "sue", "jordan", "maddie"]);
    expect(maxEnergy(world, base)).toBe(5);
    expect(currentEnergy(world, base)).toBe(5);
    expect(maxMemberVitals(world, base, "maddie")).toEqual({
      lifeMax: 4, energyMax: 6, magicMax: 2,
    });

    const damaged = withPartyVitals(world, base, {
      fae: { life: 3, energy: 2, magic: 1 },
      sue: { life: 2, energy: 1, magic: 3 },
      maddie: { life: 1, energy: 4, magic: 0 },
      "pond-pup": { life: 1, energy: 1, magic: 1 },
    });
    expect(damaged.life).toBe(3);
    expect(damaged.energy).toBe(2);
    expect(damaged.magic).toBe(1);
    expect(currentMemberVitals(world, damaged, "sue")).toEqual({ life: 2, energy: 1, magic: 3 });
    expect(currentMemberVitals(world, damaged, "maddie")).toEqual({ life: 1, energy: 4, magic: 0 });
    // Flute-only friend never stores vitals.
    const pup = damaged.party.find((member) => member.id === "pond-pup");
    expect(pup?.life).toBeUndefined();
    expect(pup?.energy).toBeUndefined();
    expect(pup?.magic).toBeUndefined();

    // Save v11 round-trip preserves Fae energy + party member vitals, and rejects invalid ints.
    const saved = parseSave(serializeSave(damaged), base);
    expect(saved).not.toBeNull();
    expect(saved?.energy).toBe(2);
    expect(saved?.party.find((m) => m.id === "sue")?.life).toBe(2);
    expect(saved?.party.find((m) => m.id === "sue")?.energy).toBe(1);
    expect(saved?.party.find((m) => m.id === "sue")?.magic).toBe(3);
    expect(stableHash(saved)).toBe(stableHash(damaged));

    const badEnergy = JSON.stringify({ version: 11, state: { ...base, energy: -1 } });
    expect(parseSave(badEnergy, base)).toBeNull();
    const badPartyLife = JSON.stringify({
      version: 11,
      state: {
        ...base,
        party: base.party.map((m, idx) => (idx === 0 ? { ...m, life: 100 } : m)),
      },
    });
    expect(parseSave(badPartyLife, base)).toBeNull();
    const badPartyEnergy = JSON.stringify({
      version: 11,
      state: {
        ...base,
        party: base.party.map((m, idx) => (idx === 0 ? { ...m, energy: 1.5 } : m)),
      },
    });
    expect(parseSave(badPartyEnergy, base)).toBeNull();
    const badPartyMagic = JSON.stringify({
      version: 11,
      state: {
        ...base,
        party: base.party.map((m, idx) => (idx === 0 ? { ...m, magic: -2 } : m)),
      },
    });
    expect(parseSave(badPartyMagic, base)).toBeNull();

    // spawnParty preserves party member vitals across door transitions.
    const plaza = world.areas.plaza!;
    const spawn = plaza.spawns.fountain!;
    const respawned = spawnParty(
      world,
      damaged.ink,
      plaza,
      spawn,
      damaged.party.map((m) => m.id),
      damaged.party,
    );
    expect(respawned.find((m) => m.id === "sue")).toMatchObject({ life: 2, energy: 1, magic: 3 });
    expect(respawned.find((m) => m.id === "maddie")).toMatchObject({
      life: 1, energy: 4, magic: 0,
    });

    // restoreFullVitals strips vitals from both Fae and every PartyMember.
    const full = restoreFullVitals(damaged);
    expect(stableHash(full)).toBe(stableHash(base));
    expect(partyVitalsSnapshot(world, full)).toEqual({
      fae: { life: 5, energy: 5, magic: 4 },
      sue: { life: 5, energy: 4, magic: 5 },
      jordan: { life: 6, energy: 6, magic: 3 },
      maddie: { life: 4, energy: 6, magic: 2 },
    });
  });

  it("supports overworld Recover, Snack, and Treat targeting individual allies or all", () => {
    const base = createState(world, {
      area: "plaza",
      spawn: "fountain",
      seed: 1,
      party: ["sue", "maddie"],
    });
    const hurt = withPartyVitals(world, { ...base, snacks: 3, treats: { "berry-cone": 2 } }, {
      fae: { life: 2, energy: 2, magic: 4 },
      sue: { life: 2, energy: 1, magic: 2 },
      maddie: { life: 1, energy: 3, magic: 1 },
    });

    // Individual Recover: Fae heals Maddie (2 MP -> +3 HP on Maddie).
    const recMaddie = castOverworldRecover(world, hurt, "maddie", "fae");
    expect(recMaddie).not.toBeNull();
    expect(recMaddie?.spentMagic).toBe(2);
    expect(recMaddie?.healedLife).toBe(3);
    expect(recMaddie?.affectedCount).toBe(1);
    expect(currentMemberVitals(world, recMaddie!.state, "maddie").life).toBe(4);
    expect(currentMemberVitals(world, recMaddie!.state, "fae").magic).toBe(2);

    // All Recover: requires 3 MP (Fae at 2 MP rejected; Sue at 5 MP or Fae at 4 MP succeeds).
    expect(castOverworldRecover(world, recMaddie!.state, "all", "fae")).toBeNull();
    const recAll = castOverworldRecover(world, hurt, "all", "fae");
    expect(recAll).not.toBeNull();
    expect(recAll?.spentMagic).toBe(3);
    // singleHeal=3 -> recoverAllHealAmount(3)=2 each across 3 members -> +6 total.
    expect(recAll?.healedLife).toBe(6);
    expect(recAll?.affectedCount).toBe(3);
    expect(currentMemberVitals(world, recAll!.state, "fae")).toEqual({
      life: 4, energy: 2, magic: 1,
    });
    expect(currentMemberVitals(world, recAll!.state, "sue").life).toBe(4);
    expect(currentMemberVitals(world, recAll!.state, "maddie").life).toBe(3);

    // Individual Snack on Sue restores full +2 HP, +2 EN, +1 MP.
    const snackSue = useOverworldSnack(world, hurt, "sue");
    expect(snackSue?.healedLife).toBe(2);
    expect(snackSue?.restoredEnergy).toBe(2);
    expect(snackSue?.restoredMagic).toBe(1);
    expect(snackSue?.affectedCount).toBe(1);
    expect(currentMemberVitals(world, snackSue!.state, "sue")).toEqual({
      life: 4, energy: 3, magic: 3,
    });

    // All Snack shares ceil(50%) (+1 HP, +1 EN, +1 MP) to every member.
    const snackAll = useOverworldSnack(world, hurt, "all");
    expect(snackAll?.affectedCount).toBe(3);
    expect(currentMemberVitals(world, snackAll!.state, "fae")).toEqual({
      life: 3, energy: 3, magic: 4,
    });
    expect(currentMemberVitals(world, snackAll!.state, "sue")).toEqual({
      life: 3, energy: 2, magic: 3,
    });
    expect(currentMemberVitals(world, snackAll!.state, "maddie")).toEqual({
      life: 2, energy: 4, magic: 2,
    });

    // All Treat (berry-cone: +3 HP, +3 EN, +2 MP -> shareAll: +2 HP, +2 EN, +1 MP each).
    const treatAll = useOverworldTreat(world, hurt, "berry-cone", "all");
    expect(treatAll?.treatName).toBe("Berry Swirl Cone");
    expect(treatAll?.affectedCount).toBe(3);
    expect(currentMemberVitals(world, treatAll!.state, "sue")).toEqual({
      life: 4, energy: 3, magic: 3,
    });
    expect(currentMemberVitals(world, treatAll!.state, "maddie")).toEqual({
      life: 3, energy: 5, magic: 2,
    });
  });
});

describe("Phase 1: battle Energy, 0-HP resting/revival, ally target, and persistence", () => {
  it("spends 0 Energy on GREAT, 1 Energy on GOOD/MISS, and scales 0-Energy moves to 75%", () => {
    const runSoothe = (startEnergy: number, targetOffset: number) => {
      const base = makeBattleState({ energy: startEnergy }, { calm: 0 }, "fountain-frog", []);
      const ringSpec = world.battle.commands.soothe.check;
      if (ringSpec.kind !== "ring") throw new Error("expected ring check");
      const inCheck: State = {
        ...base,
        battle: {
          ...base.battle!,
          phase: "check",
          command: "soothe",
          check: {
            ...createCheck(ringSpec, "critter"),
            tick: ringSpec.targetTick + targetOffset - 1,
          },
        },
      };
      return step(world, inCheck, { ...none, confirm: true }).state;
    };

    // GREAT: 0 Energy spent, full 21 calm.
    const greatRes = runSoothe(5, 0);
    expect(greatRes.battle?.lastGrade).toBe("great");
    expect(greatRes.battle?.calm).toBe(21);
    expect(battleMemberVitals(world, greatRes, greatRes.battle!, "fae").energy).toBe(5);

    // GOOD: 1 Energy spent, full 21 calm.
    const goodRes = runSoothe(5, 6);
    expect(goodRes.battle?.lastGrade).toBe("good");
    expect(goodRes.battle?.calm).toBe(21);
    expect(battleMemberVitals(world, goodRes, goodRes.battle!, "fae").energy).toBe(4);

    // MISS: 1 Energy spent, 0 calm.
    const missRes = runSoothe(4, 15);
    expect(missRes.battle?.lastGrade).toBe("miss");
    expect(missRes.battle?.calm).toBe(0);
    expect(battleMemberVitals(world, missRes, missRes.battle!, "fae").energy).toBe(3);

    // 0 Energy: move still executes at 75% calm (Math.round(21 * 0.75) = 16), never soft-locks!
    const tiredRes = runSoothe(0, 0);
    expect(tiredRes.battle?.lastGrade).toBe("great");
    expect(tiredRes.battle?.calm).toBe(Math.round(21 * 0.75));
    expect(battleMemberVitals(world, tiredRes, tiredRes.battle!, "fae").energy).toBe(0);
  });

  it("targets bursts at active actor, skips 0-HP resting members, blocks combos, revives", () => {
    const start = makeBattleState(
      {},
      {
        actorIndex: 1, // Sue
        partyVitals: {
          fae: { life: 5, energy: 5, magic: 4 },
          sue: { life: 1, energy: 4, magic: 5 },
          maddie: { life: 4, energy: 6, magic: 2 },
        },
        sparkle: 3,
      },
      "fountain-frog",
      ["maddie", "sue"],
    );
    // Burst on Sue's turn hits Sue (not Fae) -> Sue drops to 0 HP (Resting), battle continues!
    const burstCheck = createCheck(
      { kind: "ring", ticks: 60, targetTick: 30, greatWindow: 5, goodWindow: 11 },
      "fae",
      false,
    );
    const midBurst: State = {
      ...start,
      battle: {
        ...start.battle!,
        phase: "check",
        check: { ...burstCheck, tick: 45 }, // miss -> 1 dmg to Sue
      },
    };
    const afterBurst = step(world, midBurst, { ...none, confirm: true }).state;
    expect(afterBurst.battle?.phase).toBe("burstResult");
    expect(afterBurst.battle?.partyVitals?.sue?.life).toBe(0);
    expect(afterBurst.battle?.partyVitals?.fae?.life).toBe(5);
    expect(battleView(world, afterBurst)?.partyVitals.find((m) => m.id === "sue")?.resting).toBe(
      true,
    );

    // Confirming burstResult does NOT trigger defeat because Fae & Maddie are standing!
    const releasedBurst = step(world, afterBurst, none).state;
    const maddieTurn = press({
      ...releasedBurst,
      battle: { ...releasedBurst.battle!, revealed: releasedBurst.battle!.message.length },
    }).state;
    expect(maddieTurn.battle?.phase).toBe("command");
    expect(maddieTurn.battle?.actorIndex).toBe(2); // Maddie

    // Advance from Maddie -> skips resting Sue -> goes straight to Fae (index 0)!
    const faeTurn = press({
      ...maddieTurn,
      battle: { ...maddieTurn.battle!, phase: "burstResult", message: "", revealed: 0 },
    }).state;
    expect(faeTurn.battle?.actorIndex).toBe(0);
    // Bubblegum Lasso Spin (Fae + Sue) is unavailable while Sue is resting,
    // while Yarn-Ball Lullaby (Fae + Maddie) remains available!
    const cmdIds = battleCommands(world, faeTurn).map((cmd) => cmd.id);
    expect(cmdIds).toContain("combo:yarn-ball-lullaby");
    expect(cmdIds).not.toContain("combo:bubblegum-lasso-spin");

    // Fae casts Recover -> allyTarget defaults to resting Sue (index 1, 0/5 ratio) -> revives Sue!
    const faeReady: State = {
      ...faeTurn,
      battle: { ...faeTurn.battle!, revealed: faeTurn.battle!.message.length },
    };
    const recoverOpen = step(world, faeReady, { ...none, choose: 1 }).state;
    expect(recoverOpen.battle?.allyTarget).toEqual({ action: "recover", selected: 1 });
    const tray = battleView(world, recoverOpen)?.allyTargetTray;
    expect(tray?.find((item) => item.id === "sue")?.resting).toBe(true);
    expect(tray?.find((item) => item.id === "sue")?.selected).toBe(true);
    const revived = press(recoverOpen).state;
    expect(revived.battle?.phase).toBe("result");
    expect(revived.battle?.partyVitals?.sue?.life).toBe(3);
    expect(revived.battle?.partyVitals?.fae?.magic).toBe(2);
  });

  it("handles solo bypass, Recover All MP gate, cancel back, and Snack All calm + healing", () => {
    // Solo Fae bypasses allyTarget on Recover and plain Snack.
    const solo = makeBattleState(
      { life: 2, energy: 2, magic: 4, snacks: 2 },
      { selected: 1, energy: 2 },
      "fountain-frog",
      [],
    );
    const soloRec = press(solo).state;
    expect(soloRec.battle?.phase).toBe("result");
    expect(soloRec.battle?.allyTarget).toBeUndefined();
    expect(soloRec.battle?.energy).toBe(5);

    // Multi-member Recover with 2 MP disables "All Party" and Up/Down skips it.
    const twoMp = makeBattleState(
      { life: 2, magic: 2 },
      {
        selected: 1,
        energy: 2,
        partyVitals: {
          fae: { life: 2, energy: 5, magic: 2 },
          sue: { life: 3, energy: 4, magic: 5 },
          maddie: { life: 2, energy: 6, magic: 2 },
        },
      },
      "fountain-frog",
      ["maddie", "sue"],
    );
    const opened = press(twoMp).state;
    const tray = battleView(world, opened)?.allyTargetTray;
    const allItem = tray?.find((item) => item.id === "all");
    expect(allItem?.disabled).toBe(true);
    // Choosing disabled "all" index is a no-op; Cancel closes without spending turn.
    const allIdx = tray?.findIndex((item) => item.id === "all") ?? -1;
    const ignored = step(world, opened, { ...none, choose: allIdx }).state;
    expect(ignored.battle?.allyTarget).toBeDefined();
    const cancelled = press(ignored, "cancel").state;
    expect(cancelled.battle?.allyTarget).toBeUndefined();
    expect(cancelled.battle?.phase).toBe("command");
    expect(cancelled.battle?.partyVitals?.fae?.magic).toBe(2);

    // Cancel from treat allyTarget returns to treatMenu without spending turn!
    const withTreat = makeBattleState(
      { snacks: 1, treats: { "berry-cone": 1 }, life: 2, energy: 1, magic: 1 },
      { selected: 2, energy: 2, feelings: ["hungry", null, null] },
      "fountain-frog",
      ["maddie"],
    );
    const treatMenuOpen = press(withTreat).state;
    const treatTargetOpen = step(world, treatMenuOpen, { ...none, choose: 1 }).state;
    expect(treatTargetOpen.battle?.allyTarget?.action).toEqual({ treatId: "berry-cone" });
    expect(battleView(world, treatTargetOpen)?.treatTray).toBeNull();
    const backToTreat = press(treatTargetOpen, "cancel").state;
    expect(backToTreat.battle?.allyTarget).toBeUndefined();
    expect(backToTreat.battle?.treatMenu).toBe(true);
    expect(backToTreat.treats?.["berry-cone"]).toBe(1);

    // Treat All restores shareAllAmount to everyone AND applies full calm + feelingBonus!
    // (berry-cone is a favourite of frog: favouriteCalm 50 + feelingBonus 15 = 65.)
    const reopenTarget = step(world, backToTreat, { ...none, choose: 1 }).state;
    const allChoice = battleView(world, reopenTarget)?.allyTargetTray?.findIndex(
      (item) => item.id === "all",
    ) ?? -1;
    const afterAllTreat = step(world, reopenTarget, { ...none, choose: allChoice }).state;
    expect(afterAllTreat.battle?.phase).toBe("result");
    expect(afterAllTreat.battle?.answered).toBe(true);
    expect(afterAllTreat.battle?.calm).toBe(50 + world.battle.feelingBonus);
    expect(afterAllTreat.battle?.partyVitals?.fae).toEqual({ life: 4, energy: 3, magic: 2 });
    expect(afterAllTreat.battle?.partyVitals?.maddie).toEqual({ life: 4, energy: 6, magic: 2 });

    // Recover All (3 MP) heals every roster member including 0-HP allies.
    const recAllStart = makeBattleState(
      {},
      {
        selected: 1,
        partyVitals: {
          fae: { life: 2, energy: 5, magic: 4 },
          sue: { life: 0, energy: 4, magic: 5 },
          maddie: { life: 1, energy: 6, magic: 2 },
        },
      },
      "fountain-frog",
      ["maddie", "sue"],
    );
    const recAllOpen = press(recAllStart).state;
    const recAllIdx = battleView(world, recAllOpen)?.allyTargetTray?.findIndex(
      (item) => item.id === "all",
    ) ?? -1;
    const recAllDone = step(world, recAllOpen, { ...none, choose: recAllIdx }).state;
    expect(recAllDone.battle?.partyVitals?.fae).toEqual({ life: 4, energy: 5, magic: 1 });
    expect(recAllDone.battle?.partyVitals?.sue?.life).toBe(2);
    expect(recAllDone.battle?.partyVitals?.maddie?.life).toBe(3);
  });

  it("persists per-member vitals on reward/run, restores leveled, protects Encore", () => {
    // Reward persists remaining life (0 clamped to 1), energy, magic for non-leveled members.
    const atReward = makeBattleState(
      { xp: xpForLevel(4) + 5 },
      {
        phase: "reward",
        message: "Done!",
        revealed: 5,
        calm: 100,
        command: "soothe",
        energy: 2,
        partyVitals: {
          fae: { life: 2, energy: 3, magic: 2 },
          sue: { life: 0, energy: 2, magic: 1 },
          maddie: { life: 3, energy: 4, magic: 1 },
        },
      },
      "fountain-frog",
      ["maddie", "sue"],
    );
    const afterWin = press(atReward).state;
    expect(afterWin.battle).toBeNull();
    expect(currentMemberVitals(world, afterWin, "fae")).toEqual({ life: 2, energy: 3, magic: 2 });
    expect(currentMemberVitals(world, afterWin, "sue")).toEqual({ life: 1, energy: 2, magic: 1 });
    expect(currentMemberVitals(world, afterWin, "maddie")).toEqual({
      life: 3, energy: 4, magic: 1,
    });

    // Party member level-up restores ONLY that member's full vitals when Fae didn't level up!
    const sueAlmostLv2Base = makeBattleState(
      { xp: xpForLevel(4) + 5 },
      {
        phase: "reward",
        message: "Done!",
        revealed: 5,
        calm: 100,
        command: "cast",
        energy: 2,
        partyVitals: {
          fae: { life: 2, energy: 3, magic: 2 },
          sue: { life: 1, energy: 1, magic: 1 },
          maddie: { life: 2, energy: 3, magic: 1 },
        },
      },
      "fountain-frog",
      ["maddie", "sue"],
    );
    const sueAlmostLv2: State = {
      ...sueAlmostLv2Base,
      party: sueAlmostLv2Base.party.map((m) => (m.id === "sue" ? { ...m, xp: 10 } : m)),
    };
    const afterSueLevel = press(sueAlmostLv2);
    expect(
      afterSueLevel.events.some((e) => e.type === "level-up" && e.member === "sue"),
    ).toBe(true);
    expect(currentMemberVitals(world, afterSueLevel.state, "sue")).toEqual({
      life: 5, energy: 4, magic: 5,
    });
    // Fae & Maddie kept their damaged battle vitals.
    expect(currentMemberVitals(world, afterSueLevel.state, "fae")).toEqual({
      life: 2, energy: 3, magic: 2,
    });
    expect(currentMemberVitals(world, afterSueLevel.state, "maddie")).toEqual({
      life: 2, energy: 3, magic: 1,
    });
    expect(recoverHealAmountForMember(world, afterSueLevel.state, "sue")).toBe(3);

    // Encore battle starts with full vitals and leaves damaged overworld vitals untouched on exit.
    const damagedOverworld = withPartyVitals(
      world,
      {
        ...createState(world, fixtureOf("plaza")),
        critters: { ...createState(world, fixtureOf("plaza")).critters, gull: "calm" },
      },
      { fae: { life: 2, energy: 1, magic: 1 }, maddie: { life: 1, energy: 2, magic: 0 } },
    );
    const inEncore = startEncoreBattle(world, damagedOverworld, "gull", [], "instant");
    expect(inEncore.battle?.partyVitals?.fae).toEqual({ life: 5, energy: 5, magic: 4 });
    expect(inEncore.battle?.partyVitals?.maddie).toEqual({ life: 4, energy: 6, magic: 2 });
    const exitingEncore = press({
      ...inEncore,
      battle: { ...inEncore.battle!, phase: "run", message: "Exit", revealed: 4 },
    }).state;
    expect(exitingEncore.battle).toBeNull();
    expect(currentMemberVitals(world, exitingEncore, "fae")).toEqual({
      life: 2, energy: 1, magic: 1,
    });
    expect(currentMemberVitals(world, exitingEncore, "maddie")).toEqual({
      life: 1, energy: 2, magic: 0,
    });
  });
});

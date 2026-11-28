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
  addTreat,
  battleCommands,
  battleView,
  blankInput,
  carriedTreats,
  castOverworldRecover,
  createState,
  currentLife,
  currentMagic,
  findRestSpot,
  magicPoolForLevel,
  maxLife,
  maxMagic,
  parseSave,
  recoverHealAmount,
  recoverMagicCost,
  respawnAtSafeSpot,
  REST_SPOTS,
  restoreFullVitals,
  serializeSave,
  stableHash,
  startBattle,
  step,
  treatMagicValue,
  useOverworldSnack,
  useOverworldTreat,
  withVitals,
  type Battle,
  type State,
} from "../../src/core";
import {
  buildBattleHudView,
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
    const afterLv1 = press(lv1).state;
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
    const afterLv5 = press(lv5).state;
    expect(afterLv5.battle?.energy).toBe(5);
    expect(afterLv5.magic).toBe(2);
  });

  it("switches Recover to Breathe when MP < 2, restoring +1 MP and clearing own cooldown", () => {
    const lowMp = makeBattleState(
      { magic: 1 },
      { actorIndex: 1, selected: 1, energy: 2, rest: { cast: 2, play: 2 } },
    );
    const slot = battleCommands(world, lowMp)[1];
    if (slot === undefined) throw new Error("missing recover slot");
    expect(slot).toMatchObject({
      id: "recover",
      label: "Breathe",
      detail: "+1 MP",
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

    const after = press(lowMp).state;
    expect(after.battle?.phase).toBe("result");
    expect(after.battle?.energy).toBe(2);
    expect(after.magic).toBe(2);
    expect(after.battle?.rest).toEqual({ play: 1 });
    expect(after.battle?.message).toContain("Sue");
    expect(after.battle?.message).toContain("+1 MP");
  });

  it("restores both Life and Magic for Plain Snack and Specialty Treats in battle", () => {
    const withSnack = makeBattleState(
      { snacks: 2, magic: 1 },
      { selected: 2, energy: 2 },
    );
    const afterSnack = press(withSnack).state;
    expect(afterSnack.snacks).toBe(1);
    expect(afterSnack.battle?.energy).toBe(4);
    expect(afterSnack.magic).toBe(2);

    const withTreat = makeBattleState(
      { snacks: 1, treats: { "berry-cone": 1 }, magic: 1, xp: xpForLevel(4) },
      { selected: 2, energy: 2 },
    );
    const opened = press(withTreat).state;
    const tray = battleView(world, opened)?.treatTray;
    expect(tray?.items[0]?.description).toBe("+2 leaves, +1 MP, +5 calm");
    expect(tray?.items[1]?.description).toBe("+3 leaves, +2 MP, +20 calm");

    const afterTreat = step(world, opened, { ...none, choose: 1 }).state;
    expect(afterTreat.treats).toBeUndefined();
    expect(afterTreat.battle?.energy).toBe(5);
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
      { life: 3, magic: 2 },
    );
    expect(buildOverworldVitalsView({ world, state: plaza, overworldFree: true })).toEqual({
      visible: true,
      level: 4,
      life: 3,
      lifeMax: 6,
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
    expect(hud.popupSnapshot?.magic).toBe(2);

    const openJournalState = withVitals(
      world,
      addTreat(
        { ...createState(world, fixtureOf("plaza")), xp: xpForLevel(5), journalOpen: true },
        "berry-cone",
        2,
      ),
      { life: 3, magic: 2 },
    );
    expect(carriedTreats(world, openJournalState)).toEqual([
      { id: "berry-cone", name: "Berry Swirl Cone", count: 2, energy: 3, magic: 2 },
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
      magic: 2,
      magicMax: 6,
      recoverHeal: 4,
      recoverCost: 2,
      snackLife: 2,
      snackMagic: 1,
    });
    expect(journal.treats).toEqual([
      { id: "berry-cone", name: "Berry Swirl Cone", count: 2, energy: 3, magic: 2 },
    ]);
  });

  it("formats concise Journal camp status strings cleanly", () => {
    expect(formatRecoverStatus(3)).toBe("Recovered +3 leaves!");
    expect(formatRecoverStatus(1)).toBe("Recovered +1 leaf!");
    expect(formatSnackStatus(2, 1)).toBe("Ate a snack: +2 leaves, +1 MP!");
    expect(formatSnackStatus(0, 1)).toBe("Ate a snack: +1 MP!");
    expect(formatTreatStatus("Berry Swirl Cone", 3, 2)).toBe(
      "Enjoyed Berry Swirl Cone: +3 leaves, +2 MP!",
    );
  });
});

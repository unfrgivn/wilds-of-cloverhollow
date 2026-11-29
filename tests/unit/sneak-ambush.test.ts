import { describe, expect, it } from "vitest";
import {
  battleView,
  blankInput,
  burstDamage,
  createState,
  critterSeesPlayer,
  currentLife,
  firstTouch,
  isBehindFacing,
  levelForXp,
  soundCues,
  startBattle,
  statsForLevel,
  step,
  type Direction,
  type Point,
  type State,
  type Wild,
} from "../../src/core";
import { loadContent } from "../../src/content/load";
import * as BattleChoreo from "../../src/render/battle-choreography";
import * as BattleVfx from "../../src/render/battle-vfx";
import * as BattleVfxStatuses from "../../src/render/battle-vfx-statuses";
import type { BattleVfxParticle } from "../../src/render/battle-vfx";
import { classifyBattlePopup, type BattlePopupSnapshot } from "../../src/ui/battle-popups";

const content = loadContent();
const world = content.world;
const roam = world.tunables.roam;
const pup = world.critters.pup;
if (pup === undefined) throw new Error("pup critter missing");
const parkFixture = content.fixtures.park;
if (parkFixture === undefined) throw new Error("park fixture missing");

function makeWild(overrides: Partial<Wild> = {}): Wild {
  return {
    kind: "pup",
    den: 0,
    mood: "chaos",
    x: 200,
    y: 200,
    home: { x: 200, y: 200 },
    target: { x: 200, y: 200 },
    pauseTicks: 1000,
    cooldownTicks: 0,
    facing: "right",
    moving: false,
    notice: 0,
    ...overrides,
  };
}

function confirmBattlePhase(start: State): State {
  let state = start;
  const phase = state.battle?.phase;
  for (let i = 0; i < 300; i += 1) {
    if (state.battle === null || state.battle.phase !== phase) return state;
    const revealed = state.battle.revealed >= state.battle.message.length;
    state = step(world, state, { ...blankInput(), confirm: revealed && i % 2 === 0 }).state;
  }
  throw new Error(`battle stayed in phase ${String(phase)}`);
}

describe("isBehindFacing (trig-free 4-direction blind spot)", () => {
  const origin: Point = { x: 100, y: 100 };

  const cases: readonly {
    facing: Direction;
    behind: Point;
    front: Point;
    side: Point;
  }[] = [
    {
      facing: "up",
      behind: { x: 100, y: 140 },
      front: { x: 100, y: 60 },
      side: { x: 140, y: 100 },
    },
    {
      facing: "down",
      behind: { x: 100, y: 60 },
      front: { x: 100, y: 140 },
      side: { x: 60, y: 100 },
    },
    {
      facing: "left",
      behind: { x: 140, y: 100 },
      front: { x: 60, y: 100 },
      side: { x: 100, y: 60 },
    },
    {
      facing: "right",
      behind: { x: 60, y: 100 },
      front: { x: 140, y: 100 },
      side: { x: 100, y: 140 },
    },
  ];

  for (const item of cases) {
    it(`checks behind, front, side, and overlap for facing=${item.facing}`, () => {
      expect(isBehindFacing(item.facing, origin, item.behind)).toBe(true);
      expect(isBehindFacing(item.facing, origin, item.front)).toBe(false);
      expect(isBehindFacing(item.facing, origin, item.side)).toBe(false);
      expect(isBehindFacing(item.facing, origin, origin)).toBe(false);
    });
  }
});

describe("critterSeesPlayer (blind spot when unaware, 360° once alerted)", () => {
  const home: Point = { x: 200, y: 200 };
  const leash = 300;

  it("cannot see Fae strictly behind its facing while unaware", () => {
    const unaware = makeWild({ facing: "right", notice: 0 });
    expect(critterSeesPlayer(unaware, { x: 120, y: 200 }, home, leash, roam)).toBe(false);
    expect(critterSeesPlayer(unaware, { x: 280, y: 200 }, home, leash, roam)).toBe(true);
    expect(critterSeesPlayer(unaware, { x: 200, y: 120 }, home, leash, roam)).toBe(true);
  });

  it("tracks 360 degrees once alerted (noticed)", () => {
    const chasing = makeWild({ facing: "right", notice: roam.noticeTicks });
    expect(critterSeesPlayer(chasing, { x: 120, y: 200 }, home, leash, roam)).toBe(true);
    expect(critterSeesPlayer(chasing, { x: 280, y: 200 }, home, leash, roam)).toBe(true);
  });

  it("respects cooldown, sight distance, and leash", () => {
    const cooling = makeWild({ facing: "right", cooldownTicks: 5, notice: roam.noticeTicks });
    expect(critterSeesPlayer(cooling, { x: 250, y: 200 }, home, leash, roam)).toBe(false);
    const awake = makeWild({ facing: "right", notice: roam.noticeTicks });
    expect(
      critterSeesPlayer(awake, { x: 200 + roam.sight + 5, y: 200 }, home, leash, roam),
    ).toBe(false);
    expect(critterSeesPlayer(awake, { x: 250, y: 200 }, { x: 600, y: 200 }, leash, roam)).toBe(
      false,
    );
  });
});

describe("firstTouch (symmetric sneak & ambush rules)", () => {
  it("classifies sneak, surprised, even, caught, and ambushed", () => {
    const unawareRight = makeWild({ x: 200, y: 200, facing: "right", notice: 0 });
    // Fae approaches from behind the critter (left of it, moving right).
    expect(firstTouch(unawareRight, roam, { x: 130, y: 200 }, { x: 134, y: 200 }, "right")).toBe(
      "sneak",
    );
    // Fae approaches from in front of an unaware critter (right of it, moving left).
    expect(firstTouch(unawareRight, roam, { x: 270, y: 200 }, { x: 266, y: 200 }, "left")).toBe(
      "surprised",
    );
    // Chasing critter, Fae walks toward it -> even.
    const chasing = makeWild({ x: 200, y: 200, facing: "left", notice: roam.noticeTicks });
    expect(firstTouch(chasing, roam, { x: 130, y: 200 }, { x: 134, y: 200 }, "right")).toBe(
      "even",
    );
    // Chasing critter meets Fae from her front while she stands still -> caught.
    expect(firstTouch(chasing, roam, { x: 130, y: 200 }, { x: 130, y: 200 }, "right")).toBe(
      "caught",
    );
    // Chasing critter hits Fae from behind while she faces away -> ambushed.
    expect(firstTouch(chasing, roam, { x: 130, y: 200 }, { x: 130, y: 200 }, "left")).toBe(
      "ambushed",
    );
    // Unaware wandering critter bumps Fae's back while she walks away -> ambushed.
    expect(firstTouch(unawareRight, roam, { x: 270, y: 200 }, { x: 274, y: 200 }, "right")).toBe(
      "ambushed",
    );
  });
});

describe("startBattle, Turn 0 enemy ambush big first hit, and BattleView", () => {
  it("opens single-foe player sneak with ambush=player, calm=45, turn=1, and sneak line", () => {
    const base = createState(world, parkFixture);
    const wildCritter = makeWild({ x: 200, y: 200, facing: "right", notice: 0 });
    const state: State = { ...base, player: { x: 130, y: 200 }, facing: "right" };
    const battle = startBattle(world, state, pup, wildCritter, { x: 134, y: 200 });
    expect(battle.ambush).toBe("player");
    expect(battle.calm).toBe(45);
    expect(battle.turn).toBe(1);
    expect(battle.message).toBe(
      "Fae sneaks up behind the Zoomie Pup for a big surprise first hit!",
    );
    const view = battleView(world, { ...state, battle });
    expect(view?.ambush).toBe("player");
  });

  it("opens multi-foe formation with sneak and enemy ambush options", () => {
    const laneSpawn = Object.keys(world.areas.lane!.spawns)[0]!;
    const base = createState(world, {
      area: "lane",
      spawn: laneSpawn,
      party: ["maddie", "sue"],
    });
    const withCalms: State = {
      ...base,
      calms: { pup: 1, lamb: 1 },
      player: { x: 130, y: 200 },
      facing: "right",
    };
    const sneakCritter = makeWild({ x: 200, y: 200, facing: "right", notice: 0 });
    const sneakBattle = startBattle(world, withCalms, pup, sneakCritter, { x: 134, y: 200 });
    expect(sneakBattle.foes?.length).toBeGreaterThan(1);
    expect(sneakBattle.ambush).toBe("player");
    expect(sneakBattle.calm).toBe(45);
    expect(sneakBattle.turn).toBe(1);
    expect(sneakBattle.message).toBe(
      "Fae sneaks up behind the Zoomie Pup for a big surprise first hit!",
    );

    const enemyAmbushState: State = { ...withCalms, facing: "left" };
    const ambushCritter = makeWild({ x: 200, y: 200, facing: "left", notice: roam.noticeTicks });
    const enemyBattle = startBattle(world, enemyAmbushState, pup, ambushCritter, {
      x: 130,
      y: 200,
    });
    expect(enemyBattle.foes?.length).toBeGreaterThan(1);
    expect(enemyBattle.ambush).toBe("enemy");
    expect(enemyBattle.calm).toBe(0);
    expect(enemyBattle.turn).toBe(0);
    expect(enemyBattle.message).toBe(
      "The Zoomie Pup sneaks up behind Fae for a big surprise first hit!",
    );
  });

  it("executes guaranteed bigBurst damage on Turn 0 enemy ambush then opens Turn 1", () => {
    const base = createState(world, { ...parkFixture, party: ["maddie", "sue"] });
    const wildCritter = makeWild({ x: 200, y: 200, facing: "left", notice: roam.noticeTicks });
    const start: State = { ...base, player: { x: 130, y: 200 }, facing: "left" };
    const battle = startBattle(world, start, pup, wildCritter, { x: 130, y: 200 });
    expect(battle.ambush).toBe("enemy");
    expect(battle.turn).toBe(0);
    expect(battle.message).toBe(
      "The Zoomie Pup sneaks up behind Fae for a big surprise first hit!",
    );

    const lifeBefore = currentLife(world, start);
    const guard = statsForLevel(world.levels, levelForXp(world.levels, start.xp)).guard;
    const expectedDamage = burstDamage(world.levels, pup.id, "miss", true, guard);
    const bigBurst = world.levels.critters[pup.id]?.bigBurst ?? 0;
    expect(expectedDamage).toBe(Math.max(1, bigBurst - guard));

    // intro -> burst -> burstResult (guaranteed big hit) -> command (turn 1)
    const inBurst = confirmBattlePhase({ ...start, battle });
    expect(inBurst.battle?.phase).toBe("burst");
    expect(inBurst.battle?.turn).toBe(0);
    const rngBeforeBurst = inBurst.rng;

    const afterHit = confirmBattlePhase(inBurst);
    expect(afterHit.battle?.phase).toBe("burstResult");
    expect(afterHit.battle?.lastGrade).toBe("miss");
    expect(afterHit.rng).toBe(rngBeforeBurst);
    expect(afterHit.battle?.partyVitals?.fae?.life).toBe(Math.max(0, lifeBefore - expectedDamage));

    const turn1 = confirmBattlePhase(afterHit);
    expect(turn1.battle?.phase).toBe("command");
    expect(turn1.battle?.turn).toBe(1);
    expect(turn1.battle?.feelings).toHaveLength(3);
  });
});

describe("battle popups, sound cues, and opening ambush VFX", () => {
  const baseSnap: BattlePopupSnapshot = {
    battleKey: "pup",
    calm: 0,
    energy: 5,
    poppedCount: 0,
    message: "",
    tick: 10,
  };

  it("classifies SURPRISE HIT! + calm for player sneak and AMBUSHED! for enemy ambush", () => {
    expect(classifyBattlePopup(null, { ...baseSnap, ambush: "player", calm: 45 })).toEqual([
      { kind: "fav", text: "SURPRISE HIT! ★", side: "critter" },
      { kind: "big", text: "+45 ★", side: "critter" },
    ]);
    expect(classifyBattlePopup(null, { ...baseSnap, ambush: "enemy", calm: 0 })).toEqual([
      { kind: "pop", text: "AMBUSHED! !", side: "fae" },
    ]);
    expect(
      classifyBattlePopup(null, { ...baseSnap, firstStrike: "lasso", ambush: "player", calm: 15 }),
    ).toEqual([{ kind: "steady", text: "LASSO FIRST-STRIKE! ✦", side: "critter" }]);
  });

  it("emits battle-great for sneak and battle-miss for ambush with battle-start", () => {
    const base = createState(world, parkFixture);
    const sneakBattle = startBattle(
      world,
      { ...base, player: { x: 130, y: 200 }, facing: "right" },
      pup,
      makeWild({ x: 200, y: 200, facing: "right", notice: 0 }),
      { x: 134, y: 200 },
    );
    expect(soundCues(base, { ...base, battle: sneakBattle }, world)).toEqual([
      "battle-great",
      "battle-start",
    ]);

    const ambushBattle = startBattle(
      world,
      { ...base, player: { x: 130, y: 200 }, facing: "left" },
      pup,
      makeWild({ x: 200, y: 200, facing: "left", notice: roam.noticeTicks }),
      { x: 130, y: 200 },
    );
    expect(soundCues(base, { ...base, battle: ambushBattle }, world)).toEqual([
      "battle-miss",
      "battle-start",
    ]);
  });

  it("emits ambush starburst VFX on critter/fae and honors reducedMotion + re-exports", () => {
    expect(BattleVfx.emitAmbushVfx).toBe(BattleVfxStatuses.emitAmbushVfx);
    expect(BattleChoreo.emitAmbushVfx).toBe(BattleVfxStatuses.emitAmbushVfx);

    const playerVfx: BattleVfxParticle[] = [];
    BattleVfxStatuses.emitAmbushVfx(
      playerVfx,
      { phase: "intro", phaseTicks: 6, ambush: "player" },
      12,
      false,
    );
    expect(playerVfx).toHaveLength(7);
    expect(playerVfx.every((p) => p.anchor === "critter")).toBe(true);
    expect(playerVfx[0]?.texture).toBe("energyRing");
    expect(playerVfx.slice(1).every((p) => p.texture === "sparkle")).toBe(true);

    const enemyVfx: BattleVfxParticle[] = [];
    BattleVfxStatuses.emitAmbushVfx(
      enemyVfx,
      { phase: "intro", phaseTicks: 6, ambush: "enemy" },
      12,
      false,
    );
    expect(enemyVfx).toHaveLength(7);
    expect(enemyVfx.every((p) => p.anchor === "fae")).toBe(true);

    const reducedA: BattleVfxParticle[] = [];
    const reducedB: BattleVfxParticle[] = [];
    BattleVfxStatuses.emitAmbushVfx(
      reducedA,
      { phase: "intro", phaseTicks: 4, ambush: "player" },
      10,
      true,
    );
    BattleVfxStatuses.emitAmbushVfx(
      reducedB,
      { phase: "intro", phaseTicks: 22, ambush: "player" },
      88,
      true,
    );
    expect(reducedA).toHaveLength(5);
    expect(reducedA).toEqual(reducedB);
    expect(reducedA.every((p) => p.rotation === 0)).toBe(true);

    const expired: BattleVfxParticle[] = [];
    BattleVfxStatuses.emitAmbushVfx(
      expired,
      { phase: "intro", phaseTicks: 28, ambush: "player" },
      90,
      true,
    );
    BattleVfxStatuses.emitAmbushVfx(
      expired,
      { phase: "intro", phaseTicks: 36, ambush: "enemy" },
      90,
      false,
    );
    BattleVfxStatuses.emitAmbushVfx(
      expired,
      { phase: "command", phaseTicks: 4, ambush: "player" },
      10,
      false,
    );
    expect(expired).toHaveLength(0);
  });
});

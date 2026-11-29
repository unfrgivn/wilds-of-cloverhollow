import {
  BOSS_PHASE2_PROFILES,
  allFormations,
  battleCommands,
  battleView,
  blankInput,
  createState,
  stableHash,
  startBattle,
  step,
  type Fixture,
  type State,
  type World,
} from "../../src/core";
import { loadContent } from "../../src/content/load";

export type FormationSimResult = {
  id: string;
  ticks: number;
  hash: string;
  coinsGained: number;
  xpGained: number;
  bossPhase2Seen: boolean;
  comboLanded: string | null;
};

type FormationPlan = {
  id: string;
  fixture: Fixture;
  preferCombo?: string;
  useFluteTurn?: number;
  cycleTargetTurn1?: boolean;
};

function playFormationOnce(world: World, plan: FormationPlan): FormationSimResult {
  let state: State = createState(world, plan.fixture);
  const startCoins = state.coins;
  const startXp = state.xp;
  let bossPhase2Seen = false;
  let comboLaunched = false;
  let comboLanded: string | null = null;
  let cycledTarget = false;

  const maxTicks = 6000;
  for (let tick = 0; tick < maxTicks && state.battle !== null; tick += 1) {
    const battle = state.battle;
    const view = battleView(world, state);
    if (view?.bossPhase2 !== null && view?.bossPhase2 !== undefined) {
      bossPhase2Seen = true;
    }

    let frame = blankInput();
    if (battle.revealed < battle.message.length) {
      frame = state.previousInput.confirm ? blankInput() : { ...blankInput(), confirm: true };
    } else if (battle.phase === "command") {
      const commands = battleCommands(world, state);
      const comboIndex =
        plan.preferCombo !== undefined && !comboLaunched
          ? commands.findIndex((c) => c.id === plan.preferCombo && !c.disabled)
          : -1;
      if (plan.cycleTargetTurn1 === true && !cycledTarget && battle.targetIndex === 0) {
        if (state.previousInput.move.x === 0) {
          frame = { ...blankInput(), move: { x: 1, y: 0 } };
          cycledTarget = true;
        }
      } else if (
        plan.useFluteTurn !== undefined &&
        battle.turn >= plan.useFluteTurn &&
        battle.fluteUsed !== true
      ) {
        frame = state.previousInput.flute === true
          ? blankInput()
          : { ...blankInput(), flute: true };
      } else if (comboIndex >= 0) {
        if (battle.selected !== comboIndex) {
          frame = state.previousInput.move.y === 0
            ? { ...blankInput(), move: { x: 0, y: 1 } }
            : blankInput();
        } else if (!state.previousInput.confirm) {
          frame = { ...blankInput(), confirm: true };
          comboLaunched = true;
        }
      } else {
        const preferred = commands.findIndex((c) => !c.disabled);
        const goal = preferred >= 0 ? preferred : 0;
        if (battle.selected !== goal) {
          frame = state.previousInput.move.y === 0
            ? { ...blankInput(), move: { x: 0, y: 1 } }
            : blankInput();
        } else if (!state.previousInput.confirm) {
          frame = { ...blankInput(), confirm: true };
        }
      }
    } else {
      frame = state.previousInput.confirm ? blankInput() : { ...blankInput(), confirm: true };
    }

    const prevPhase = battle.phase;
    state = step(world, state, frame).state;

    if (
      prevPhase === "command" &&
      plan.preferCombo !== undefined &&
      state.battle?.command === plan.preferCombo &&
      state.battle.phase === "result"
    ) {
      comboLanded = plan.preferCombo;
    }
  }

  if (state.battle !== null) {
    throw new Error(`${plan.id}: soft-lock after ${maxTicks} ticks (phase=${state.battle.phase})`);
  }
  const coinsGained = state.coins - startCoins;
  const xpGained = state.xp - startXp;
  if (coinsGained <= 0) throw new Error(`${plan.id}: expected positive coins, got ${coinsGained}`);
  if (xpGained <= 0) throw new Error(`${plan.id}: expected positive XP, got ${xpGained}`);

  const formationIds = plan.fixture.battleFormation;
  if (formationIds !== undefined) {
    const startCalms = createState(world, plan.fixture).calms;
    const totalCalmDelta = Object.entries(state.calms).reduce(
      (sum, [species, count]) => sum + (count - (startCalms[species] ?? 0)),
      0,
    );
    const formationDef =
      typeof formationIds === "string"
        ? allFormations().find((item) => item.id === formationIds)
        : undefined;
    const expectedFoes =
      formationDef !== undefined
        ? formationDef.critterIds.length
        : Array.isArray(formationIds)
          ? formationIds.length
          : 2;
    if (totalCalmDelta < expectedFoes) {
      throw new Error(`${plan.id}: expected ${expectedFoes} foes calmed, got ${totalCalmDelta}`);
    }
  }

  return {
    id: plan.id,
    ticks: state.tick,
    hash: stableHash(state),
    coinsGained,
    xpGained,
    bossPhase2Seen,
    comboLanded,
  };
}

export function runE7FormationSim(): FormationSimResult[] {
  const { world, fixtures } = loadContent();
  const bayDuo = fixtures["bay-duo"];
  const woodsDuo = fixtures["woods-duo"];
  const arcadeEncore = fixtures["arcade-encore"];
  if (bayDuo === undefined || woodsDuo === undefined || arcadeEncore === undefined) {
    throw new Error("Missing E7 formation fixtures (bay-duo, woods-duo, arcade-encore)");
  }

  const plans: FormationPlan[] = [
    {
      id: "bay-duo",
      fixture: bayDuo,
      preferCombo: "combo:bubblegum-lasso-spin",
      useFluteTurn: 3,
    },
    {
      id: "woods-duo",
      fixture: woodsDuo,
    },
    {
      id: "arcade-encore",
      fixture: arcadeEncore,
    },
    {
      id: "bay-trio",
      fixture: { ...bayDuo, battleFormation: "bay-trio" },
      cycleTargetTurn1: true,
      useFluteTurn: 3,
    },
  ];

  const results: FormationSimResult[] = [];
  for (const plan of plans) {
    const first = playFormationOnce(world, plan);
    const second = playFormationOnce(world, plan);
    if (first.hash !== second.hash) {
      throw new Error(`${plan.id}: non-deterministic hash (${first.hash} !== ${second.hash})`);
    }
    results.push(first);
  }

  const byId = new Map(results.map((r) => [r.id, r]));
  const bay = byId.get("bay-duo");
  if (bay?.comboLanded !== "combo:bubblegum-lasso-spin") {
    throw new Error("bay-duo did not land Dual Combo combo:bubblegum-lasso-spin");
  }
  const woods = byId.get("woods-duo");
  if (woods === undefined) {
    throw new Error("woods-duo did not complete");
  }
  const arcade = byId.get("arcade-encore");
  if (arcade?.bossPhase2Seen !== true) {
    throw new Error("arcade-encore did not trigger Mr. Pip Boss Phase-2");
  }
  const trio = byId.get("bay-trio");
  if (trio === undefined) throw new Error("bay-trio did not complete");

  for (const res of results) {
    console.log(
      `e7-sim ${res.id}: ${res.ticks} ticks, hash=${res.hash}, ` +
        `+${res.coinsGained}c +${res.xpGained}xp` +
        `${res.bossPhase2Seen ? " [Phase-2]" : ""}` +
        `${res.comboLanded !== null ? ` [${res.comboLanded}]` : ""}`,
    );
  }

  runE23FormationAndBossAudit(world, bayDuo);
  return results;
}

function runE23FormationAndBossAudit(world: World, baseFixture: Fixture): void {
  const formations = allFormations();
  if (formations.length < 25) {
    throw new Error(`e23-sim: expected >= 25 biome formations, found ${formations.length}`);
  }
  const e23SampleIds = ["park-trio", "hills-trio", "mist-pair", "lane-trio"];
  for (const id of e23SampleIds) {
    const first = playFormationOnce(world, {
      id,
      fixture: { ...baseFixture, battleFormation: id },
    });
    const second = playFormationOnce(world, {
      id,
      fixture: { ...baseFixture, battleFormation: id },
    });
    if (first.hash !== second.hash) {
      throw new Error(`e23-sim ${id}: non-deterministic hash (${first.hash} !== ${second.hash})`);
    }
  }
  const bossIds = [
    "gull", "arcade-keeper", "taco-chef", "principal", "lodge-keeper",
    "lifeguard", "art-teacher", "gym-pup", "moon-owl", "hooded-kid",
  ];
  const baseState = createState(world, { ...baseFixture, battleFormation: undefined });
  for (const bossId of bossIds) {
    const critter = world.critters[bossId];
    const profile = BOSS_PHASE2_PROFILES[bossId];
    if (critter === undefined || profile === undefined) {
      throw new Error(`e23-sim: missing boss or Phase-2 profile for ${bossId}`);
    }
    const halfCalm = Math.ceil(critter.calmMax * 0.5);
    const battle = startBattle(world, baseState, critter, undefined, baseState.player, "instant");
    const burstState: State = {
      ...baseState,
      battle: { ...battle, phase: "burst", calm: halfCalm, revealed: battle.message.length },
    };
    const afterBurst = step(
      world,
      burstState,
      { ...blankInput(), confirm: true },
      { textSpeed: "instant" },
    ).state;
    if (afterBurst.battle?.phase !== "burstResult" || afterBurst.battle.lastGrade === null) {
      throw new Error(
        `e23-sim ${bossId}: Phase-2 RNG burst did not resolve to burstResult ` +
          `(phase=${afterBurst.battle?.phase}, grade=${afterBurst.battle?.lastGrade})`,
      );
    }
  }
  console.log(
    `e23-sim: ${formations.length} formations verified (${e23SampleIds.join(", ")} cleared), ` +
      `${bossIds.length} mini-boss Phase-2 RNG bursts verified`,
  );
}

if (import.meta.main) {
  runE7FormationSim();
}

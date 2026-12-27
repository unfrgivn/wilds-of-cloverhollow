import {
  BIOME_FORMATIONS, battleCommands, blankInput, createState, peekabooStatus, startBattle,
  startFormationBattle, statsForCommand, step, whichOneTargetSlot, type ActionFrame,
  type CheckState, type State, type World,
} from "../../src/core";

export type EncounterEnvelope = {
  id: string;
  level: number;
  kind: "critter" | "mini-boss" | "finale" | "formation";
  standardWinRate: number;
  gentleWinRate: number;
  standardAvgTurns: number;
  gentleAvgTurns: number;
  standardMaxTurns: number;
  gentleMaxTurns: number;
};

export type LevelScalingPoint = {
  level: number;
  critterId: string;
  soothePower: number;
  standardWinRate: number;
  gentleWinRate: number;
  standardAvgTurns: number;
  gentleAvgTurns: number;
};

export type BattleBalanceReport = {
  encounters: EncounterEnvelope[];
  formations: EncounterEnvelope[];
  levelScaling: LevelScalingPoint[];
  gentleReliefChecks: {
    id: string;
    standardWinRate: number;
    gentleWinRate: number;
    standardAvgTurns: number;
    gentleAvgTurns: number;
  }[];
  errors: string[];
};

function detInt(seed: number, salt: number, bound: number): number {
  let x = (Math.imul(seed ^ 0x9e3779b9, 1664525) + Math.imul(salt + 1, 1013904223)) >>> 0;
  x ^= x >>> 16;
  return x % bound;
}

function kidReactionOffset(seed: number, turn: number, salt: number, novice: boolean): number {
  const roll = detInt(seed, turn * 97 + salt * 31, 100);
  const baseMag = novice
    ? roll < 20
      ? roll % 6
      : roll < 50
        ? 6 + (roll % 5)
        : roll < 80
          ? 11 + (roll % 5)
          : 16 + (roll % 5)
    : roll < 40
      ? roll % 4
      : roll < 75
        ? 4 + (roll % 4)
        : roll < 93
          ? 8 + (roll % 4)
          : 12 + (roll % 4);
  return (detInt(seed, turn * 53 + salt * 19, 2) === 0 ? 1 : -1) * baseMag;
}

function kidCheckFrame(
  check: CheckState,
  prev: ActionFrame,
  seed: number,
  turn: number,
  novice: boolean,
): ActionFrame {
  const offset = (salt: number): number => kidReactionOffset(seed, turn, salt, novice);
  if (check.kind === "ring") {
    const target = Math.max(1, Math.min(check.spec.ticks - 1, check.spec.targetTick + offset(1)));
    return { ...blankInput(), confirm: check.tick + 1 === target && !prev.confirm };
  }
  if (check.kind === "charge") {
    if (check.held === 0 && prev.confirm) return blankInput();
    const target = Math.max(
      1,
      Math.min(check.spec.maxTicks - 1, check.spec.targetTick + offset(2)),
    );
    return { ...blankInput(), confirm: check.held < target };
  }
  if (check.kind === "chain") {
    for (let i = 0; i < check.spec.arrivals.length; i += 1) {
      const arrival = check.spec.arrivals[i];
      if (arrival === undefined) continue;
      const delta = Math.trunc(offset(10 + i) * 0.85);
      if (check.tick + 1 === arrival + delta) {
        return { ...blankInput(), confirm: !prev.confirm };
      }
    }
    return blankInput();
  }
  if (check.kind === "catch") {
    const nextIdx = check.spec.arrivals.findIndex((arrival) => arrival > check.tick);
    if (nextIdx >= 0) {
      const arrival = check.spec.arrivals[nextIdx] ?? 0;
      const slipChance = novice ? 38 : 16;
      const slipped = detInt(seed, turn * 41 + nextIdx * 17, 100) < slipChance;
      const lead = Math.max(6, Math.floor(check.spec.travelTicks * 0.45));
      if (!slipped && arrival - check.tick <= lead) {
        const lane = check.lanes[nextIdx] ?? 1;
        return { ...blankInput(), move: { x: 0, y: lane === 0 ? -1 : lane === 2 ? 1 : 0 } };
      }
    }
    return blankInput();
  }
  if (check.kind === "lean") {
    const dead = (novice ? 28 : 12) + detInt(seed, turn * 13 + Math.floor(check.tick / 15), 10);
    const x = check.balance <= -dead ? 1 : check.balance >= dead ? -1 : 0;
    return { ...blankInput(), move: { x, y: 0 } };
  }
  if (check.kind === "trace") {
    const pt = check.path.points[check.checkpoint];
    if (pt === undefined) return blankInput();
    const dx = pt.x - check.brush.x;
    const dy = pt.y - check.brush.y;
    const dist = Math.hypot(dx, dy) || 1;
    const speed = novice ? 0.56 : 0.82;
    return { ...blankInput(), move: { x: (dx / dist) * speed, y: (dy / dist) * speed } };
  }
  if (check.kind === "peekaboo") {
    const status = peekabooStatus(check);
    if (status === "safe") return { ...blankInput(), confirm: true };
    if (status === "warning") {
      const nextPeek = check.spec.peeks.find((peek) => check.tick < peek.start);
      if (nextPeek !== undefined) {
        const elapsed = check.tick - (nextPeek.start - check.spec.warningTicks);
        return { ...blankInput(), confirm: elapsed < (novice ? 16 : 11) };
      }
      return blankInput();
    }
    const curPeek = check.spec.peeks.find((p) => check.tick >= p.start && check.tick < p.end);
    if (curPeek !== undefined && check.tick < curPeek.start + (novice ? 7 : 3)) {
      return { ...blankInput(), confirm: true };
    }
    return blankInput();
  }
  if (check.kind === "echo") {
    const stride = check.spec.demoTicks + check.spec.gapTicks;
    const demoEnd = check.spec.notes * stride;
    if (check.tick < demoEnd) return blankInput();
    const afterDemo = check.tick - demoEnd;
    const pace = novice ? 22 : 16;
    if (afterDemo > 0 && afterDemo % pace === 1 && check.entered < check.sequence.length) {
      const rawNote = check.sequence[check.entered] ?? 0;
      const slip = novice && detInt(seed, turn * 37 + check.entered * 13, 100) < 20;
      const note = slip ? (rawNote + 1) % 4 : rawNote;
      const dirs = [
        { x: 0, y: -1 },
        { x: 1, y: 0 },
        { x: 0, y: 1 },
        { x: -1, y: 0 },
      ];
      return { ...blankInput(), move: dirs[note] ?? { x: 0, y: -1 } };
    }
    return blankInput();
  }
  if (check.kind === "which-one") {
    const shuffleEnd = check.spec.showTicks + check.spec.shuffles * check.spec.swapTicks;
    if (check.tick < shuffleEnd) return blankInput();
    const target = whichOneTargetSlot(check.hidingCup, check.swaps);
    if (check.cursor !== target) {
      return prev.move.x === 0 ? { ...blankInput(), move: { x: 1, y: 0 } } : blankInput();
    }
    return prev.confirm ? blankInput() : { ...blankInput(), confirm: true };
  }
  if (check.kind === "whack") {
    const stride = check.spec.stayTicks + check.spec.gapTicks;
    const idx = Math.floor(check.tick / stride);
    const inSlot = check.tick % stride;
    const delay = (novice ? 12 : 6) + detInt(seed, turn * 29 + idx * 7, 14);
    if (idx < check.spec.pops && inSlot === delay && check.results[idx] === "pending") {
      const slot = check.slots[idx];
      if (slot === "middle") return { ...blankInput(), confirm: true };
      if (slot === "up") return { ...blankInput(), move: { x: 0, y: -1 } };
      if (slot === "right") return { ...blankInput(), move: { x: 1, y: 0 } };
      if (slot === "down") return { ...blankInput(), move: { x: 0, y: 1 } };
      if (slot === "left") return { ...blankInput(), move: { x: -1, y: 0 } };
    }
    return blankInput();
  }
  if (check.turns < check.spec.spinsNeeded) {
    if (check.tick % (novice ? 6 : 4) !== 0) return blankInput();
    const sector = check.lastSector < 0 ? 0 : (check.lastSector + 1) % 4;
    const dirs = [
      { x: 0, y: -1 },
      { x: 1, y: 0 },
      { x: 0, y: 1 },
      { x: -1, y: 0 },
    ];
    return { ...blankInput(), move: dirs[sector] ?? { x: 0, y: -1 } };
  }
  const target = Math.max(1, Math.min(check.spec.snagTicks - 1, check.spec.targetTick + offset(5)));
  return { ...blankInput(), confirm: check.snagTick + 1 === target && !prev.confirm };
}

function playBattleReal(
  world: World,
  initial: State,
  partyLen: number,
  gentleTiming: boolean,
  seed: number,
  novice: boolean,
  useSnacks: boolean,
): { won: boolean; turns: number } {
  let state = initial;
  let won = false;
  let turns = 0;
  for (let tick = 0; tick < 9000 && state.battle !== null; tick += 1) {
    const battle = state.battle;
    turns = Math.max(turns, battle.turn);
    let frame: ActionFrame = blankInput();
    if (battle.phase === "check" && battle.check !== null) {
      frame = kidCheckFrame(battle.check, state.previousInput, seed, battle.turn, novice);
    } else if (battle.phase === "command") {
      const cmds = battleCommands(world, state);
      const talkIdx = cmds.findIndex((c) => c.id === "talk" && !c.disabled);
      const snackIdx = cmds.findIndex((c) => c.id === "snack" && !c.disabled);
      const recoverIdx = cmds.findIndex((c) => c.id === "recover" && !c.disabled);
      const feelingIdx = cmds.findIndex(
        (c) => c.feeling !== null && !c.disabled && c.id !== "run",
      );
      const primaryIdx = cmds.findIndex(
        (c) => !c.disabled && c.id !== "run" && c.id !== "recover" && c.id !== "snack",
      );
      if (talkIdx >= 0) {
        frame = { ...blankInput(), choose: talkIdx, confirm: !state.previousInput.confirm };
      } else if (useSnacks && battle.energy <= 2 && snackIdx >= 0) {
        frame = { ...blankInput(), choose: snackIdx, confirm: !state.previousInput.confirm };
      } else if (useSnacks && battle.energy <= 1 && recoverIdx >= 0) {
        frame = { ...blankInput(), choose: recoverIdx, confirm: !state.previousInput.confirm };
      } else if (
        (battle.sparkle ?? 0) >= world.battle.together.chargeMax &&
        partyLen >= 2 &&
        !novice
      ) {
        frame = { ...blankInput(), cancel: !state.previousInput.cancel };
      } else {
        const pick =
          !novice && feelingIdx >= 0 ? feelingIdx : primaryIdx >= 0 ? primaryIdx : 0;
        frame = { ...blankInput(), choose: pick, confirm: !state.previousInput.confirm };
      }
    } else if (battle.phase === "talk" && battle.talk !== undefined && battle.talk !== null) {
      frame =
        battle.talk.choices.length > 0
          ? { ...blankInput(), choose: 0 }
          : { ...blankInput(), confirm: !state.previousInput.confirm };
    } else {
      if (battle.phase === "reward") won = true;
      frame = { ...blankInput(), confirm: !state.previousInput.confirm };
    }
    state = step(world, state, frame, { gentleTiming, textSpeed: "instant" }).state;
  }
  return { won, turns };
}

function partyForLevel(level: number): string[] {
  if (level >= 5) return ["maddie", "sue", "jordan"];
  if (level >= 3) return ["maddie", "sue"];
  return ["maddie"];
}

function makeBattleState(
  world: World,
  critterId: string,
  level: number,
  seed: number,
  snacks: number,
  baseCache?: Map<string, State>,
): { state: State; partyLen: number } {
  const critter = world.critters[critterId];
  if (critter === undefined) throw new Error(`Unknown critter ${critterId}`);
  const xp = world.levels.thresholds[Math.max(0, level - 1)] ?? 0;
  const party = partyForLevel(level);
  const key = `${party.length}:${seed}`;
  const cached = baseCache?.get(key);
  const base =
    cached ??
    createState(
      world,
      {
        area: "plaza",
        spawn: "fountain",
        seed,
        party,
        variables: {
          ...(level >= 3 ? { sue_joined: true } : {}),
          ...(level >= 5 ? { jordan_joined: true } : {}),
        },
      },
      seed,
    );
  if (cached === undefined) baseCache?.set(key, base);
  const prepared: State = {
    ...base,
    xp,
    snacks,
    party: base.party.map((member) => ({ ...member, xp })),
  };
  return {
    state: {
      ...prepared,
      battle: startBattle(world, prepared, critter, undefined, prepared.player, "instant"),
    },
    partyLen: party.length,
  };
}

function summarizeRuns(runs: { won: boolean; turns: number }[]): {
  winRate: number;
  avgTurns: number;
  maxTurns: number;
} {
  const wins = runs.filter((r) => r.won).length;
  const avg = runs.reduce((sum, r) => sum + r.turns, 0) / runs.length;
  const max = Math.max(...runs.map((r) => r.turns));
  return {
    winRate: Math.round((wins / runs.length) * 1000) / 1000,
    avgTurns: Math.round(avg * 10) / 10,
    maxTurns: max,
  };
}

/** Runs real `step()` battle simulations across all 29 critters, 8 formations, and Levels 1-15. */
export function auditBattleEnvelopes(world: World): BattleBalanceReport {
  const errors: string[] = [];
  const seeds = [1, 2, 3, 4, 5, 6, 7, 8];
  const baseCache = new Map<string, State>();
  const encounters: EncounterEnvelope[] = [];

  for (const [id, critter] of Object.entries(world.critters)) {
    const kind: EncounterEnvelope["kind"] =
      id === "hooded-kid"
        ? "finale"
        : critter.windUp !== null || critter.talk !== null
          ? "mini-boss"
          : "critter";
    const stdRuns = seeds.map((seed) => {
      const { state, partyLen } = makeBattleState(world, id, critter.level, seed, 2, baseCache);
      return playBattleReal(world, state, partyLen, false, seed, false, true);
    });
    const genRuns = seeds.map((seed) => {
      const { state, partyLen } = makeBattleState(world, id, critter.level, seed, 2, baseCache);
      return playBattleReal(world, state, partyLen, true, seed, false, true);
    });
    const std = summarizeRuns(stdRuns);
    const gen = summarizeRuns(genRuns);
    const maxAvgAllowed = kind === "critter" ? 9 : 12;
    if (std.winRate < 0.75) {
      errors.push(`${id}: standard win rate ${(std.winRate * 100).toFixed(0)}% < 75%`);
    }
    if (gen.winRate < 0.9 || gen.winRate < std.winRate) {
      errors.push(
        `${id}: gentle win rate ${(gen.winRate * 100).toFixed(0)}% below 90% or standard`,
      );
    }
    if (std.avgTurns < 2 || std.avgTurns > maxAvgAllowed || std.maxTurns > 14) {
      errors.push(`${id}: standard turns avg=${std.avgTurns} max=${std.maxTurns} out of envelope`);
    }
    if (gen.avgTurns < 2 || gen.avgTurns > maxAvgAllowed || gen.maxTurns > 14) {
      errors.push(`${id}: gentle turns avg=${gen.avgTurns} max=${gen.maxTurns} out of envelope`);
    }
    encounters.push({
      id,
      level: critter.level,
      kind,
      standardWinRate: std.winRate,
      gentleWinRate: gen.winRate,
      standardAvgTurns: std.avgTurns,
      gentleAvgTurns: gen.avgTurns,
      standardMaxTurns: std.maxTurns,
      gentleMaxTurns: gen.maxTurns,
    });
  }

  const formations: EncounterEnvelope[] = [];
  const formationParty = ["maddie", "sue", "jordan"];
  const formationBases = new Map<number, State>(
    seeds.slice(0, 6).map((seed) => [
      seed,
      createState(
        world,
        {
          area: "plaza",
          spawn: "fountain",
          seed,
          party: formationParty,
          variables: { sue_joined: true, jordan_joined: true },
        },
        seed,
      ),
    ]),
  );
  for (const form of BIOME_FORMATIONS) {
    const avgLevel = Math.round(
      form.critterIds.reduce((sum, cid) => sum + (world.critters[cid]?.level ?? 5), 0) /
        form.critterIds.length,
    );
    const xp = world.levels.thresholds[Math.max(0, avgLevel - 1)] ?? 0;
    const runMode = (gentle: boolean) =>
      seeds.slice(0, 6).map((seed) => {
        const base = formationBases.get(seed);
        if (base === undefined) throw new Error(`Missing cached formation base for seed ${seed}`);
        const prepared: State = {
          ...base,
          xp,
          snacks: 2,
          party: base.party.map((member) => ({ ...member, xp })),
        };
        const battle = startFormationBattle(world, prepared, form.id, "instant");
        return playBattleReal(
          world,
          { ...prepared, battle },
          formationParty.length,
          gentle,
          seed,
          false,
          true,
        );
      });
    const std = summarizeRuns(runMode(false));
    const gen = summarizeRuns(runMode(true));
    if (std.winRate < 0.8 || gen.winRate < 0.9) {
      errors.push(`formation ${form.id}: win rate std=${std.winRate} gentle=${gen.winRate}`);
    }
    // 3-foe formations with 20/75/5 RNG (fewer guaranteed Greats) can average up to ~11 turns.
    if (std.avgTurns > 12 || gen.avgTurns > 12) {
      errors.push(`formation ${form.id}: avg turns std=${std.avgTurns} gentle=${gen.avgTurns}`);
    }
    formations.push({
      id: form.id,
      level: avgLevel,
      kind: "formation",
      standardWinRate: std.winRate,
      gentleWinRate: gen.winRate,
      standardAvgTurns: std.avgTurns,
      gentleAvgTurns: gen.avgTurns,
      standardMaxTurns: std.maxTurns,
      gentleMaxTurns: gen.maxTurns,
    });
  }

  // Levels 1 to 15 smooth scaling audit (both Standard and Gentle Timing).
  const levelScaling: LevelScalingPoint[] = [];
  let prevPower = 0;
  for (let level = 1; level <= 15; level += 1) {
    const stats = statsForCommand(world.levels, "soothe", level);
    if (stats.power <= prevPower) {
      errors.push(`level ${level}: soothe power ${stats.power} did not rise past ${prevPower}`);
    }
    prevPower = stats.power;
    const critterId =
      level <= 2
        ? "fountain-frog"
        : level <= 4
          ? "raccoon"
          : level <= 5
            ? "lifeguard"
            : level <= 7
              ? "arcade-keeper"
              : "hooded-kid";
    const stdRuns = seeds.slice(0, 6).map((seed) => {
      const { state, partyLen } = makeBattleState(world, critterId, level, seed, 2, baseCache);
      return playBattleReal(world, state, partyLen, false, seed, false, true);
    });
    const genRuns = seeds.slice(0, 6).map((seed) => {
      const { state, partyLen } = makeBattleState(world, critterId, level, seed, 2, baseCache);
      return playBattleReal(world, state, partyLen, true, seed, false, true);
    });
    const std = summarizeRuns(stdRuns);
    const gen = summarizeRuns(genRuns);
    if (std.winRate < 0.75 || gen.winRate < 0.9) {
      errors.push(
        `level ${level} (${critterId}): win rate std=${std.winRate} gentle=${gen.winRate}`,
      );
    }
    levelScaling.push({
      level,
      critterId,
      soothePower: stats.power,
      standardWinRate: std.winRate,
      gentleWinRate: gen.winRate,
      standardAvgTurns: std.avgTurns,
      gentleAvgTurns: gen.avgTurns,
    });
  }

  // Younger/novice 8-year-old zero-snack stress probe proving Gentle Timing provides real relief.
  const gentleReliefChecks: BattleBalanceReport["gentleReliefChecks"] = [];
  for (const id of ["pup", "lifeguard", "moon-owl"]) {
    const critter = world.critters[id];
    if (critter === undefined) continue;
    const std = summarizeRuns(
      seeds.map((seed) => {
        const { state, partyLen } = makeBattleState(world, id, critter.level, seed, 0, baseCache);
        return playBattleReal(world, state, partyLen, false, seed, true, false);
      }),
    );
    const gen = summarizeRuns(
      seeds.map((seed) => {
        const { state, partyLen } = makeBattleState(world, id, critter.level, seed, 0, baseCache);
        return playBattleReal(world, state, partyLen, true, seed, true, false);
      }),
    );
    if (gen.winRate < std.winRate || gen.avgTurns > std.avgTurns + 0.3) {
      errors.push(
        `gentle relief regression on ${id}: std=(${std.winRate},${std.avgTurns}t) ` +
          `gentle=(${gen.winRate},${gen.avgTurns}t)`,
      );
    }
    gentleReliefChecks.push({
      id,
      standardWinRate: std.winRate,
      gentleWinRate: gen.winRate,
      standardAvgTurns: std.avgTurns,
      gentleAvgTurns: gen.avgTurns,
    });
  }

  return { encounters, formations, levelScaling, gentleReliefChecks, errors };
}

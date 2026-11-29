import {
  applyBattleVitals,
  battleCommands,
  battleMemberVitals,
  battleView,
  blankInput,
  createState,
  currentMagic,
  hasBattleStatus,
  initBattlePartyVitals,
  learnedSkillsForActor,
  levelForXp,
  levelUpEvents,
  maxMagic,
  maxMemberVitals,
  newlyLearnedSkills,
  rollAttackGrade,
  stableHash,
  step,
  type Grade,
  type State,
  type World,
} from "../../src/core";
import { loadContent } from "../../src/content/load";

const { world, fixtures } = loadContent();
const rawBayDuo = fixtures["bay-duo"];
if (rawBayDuo === undefined) throw new Error("missing bay-duo fixture");
const bayDuoFixture = rawBayDuo;

const ACTORS = ["fae", "sue", "jordan", "maddie"] as const;
type ActorId = (typeof ACTORS)[number];

const EXPECTED_BY_ACTOR: Readonly<Record<ActorId, readonly { level: number; id: string }[]>> = {
  fae: [
    { level: 3, id: "skill:lullaby-glow" },
    { level: 5, id: "skill:brush-flurry" },
    { level: 7, id: "skill:clover-shield" },
    { level: 9, id: "skill:starlight-chorus" },
    { level: 9, id: "skill:prism-lullaby" },
  ],
  maddie: [
    { level: 4, id: "skill:double-pounce" },
    { level: 6, id: "skill:cozy-purr" },
    { level: 8, id: "skill:yarn-whirl" },
    { level: 10, id: "skill:moonbeam-nap" },
    { level: 10, id: "skill:sunbeam-nap" },
  ],
  sue: [
    { level: 4, id: "skill:bubble-dome" },
    { level: 6, id: "skill:skip-stone" },
    { level: 8, id: "skill:tide-wave" },
    { level: 10, id: "skill:rainbow-net" },
    { level: 11, id: "skill:bubble-reef-chorus" },
  ],
  jordan: [
    { level: 5, id: "skill:acorn-lob" },
    { level: 7, id: "skill:pine-breeze" },
    { level: 9, id: "skill:campfire-glow" },
    { level: 11, id: "skill:comet-toss" },
    { level: 12, id: "skill:trailblazer-campfire" },
  ],
};

function assert(condition: boolean, message: string): void {
  if (!condition) throw new Error(`skills-progression: ${message}`);
}

function xpForLevel(worldRef: World, level: number): number {
  const threshold = worldRef.levels.thresholds[level - 1];
  if (threshold === undefined) throw new Error(`missing XP threshold for level ${level}`);
  return threshold;
}

function setAllLevels(worldRef: World, state: State, level: number): State {
  const xp = xpForLevel(worldRef, level);
  const next: State = {
    ...state,
    xp,
    party: state.party.map((member) => ({ ...member, xp })),
  };
  if (next.battle === null) return next;
  const partyVitals = initBattlePartyVitals(worldRef, next);
  return {
    ...next,
    battle: {
      ...next.battle,
      energy: partyVitals.fae?.life ?? next.battle.energy,
      partyVitals,
    },
  };
}

function memberBattleMp(worldRef: World, state: State, actorId: ActorId): number {
  if (state.battle === null) return currentMagic(worldRef, state);
  return battleMemberVitals(worldRef, state, state.battle, actorId).magic;
}

function confirmAllyTarget(worldRef: World, initial: State, targetId: string): State {
  let state = initial;
  const items = battleView(worldRef, state)?.allyTargetTray ?? [];
  const targetIdx = items.findIndex((item) => item.id === targetId);
  assert(targetIdx >= 0, `ally target "${targetId}" not found in [${items.map((i) => i.id)}]`);
  for (let guard = 0; guard < items.length + 2; guard += 1) {
    if (state.battle?.allyTarget?.selected === targetIdx) break;
    state = stepMoveY(worldRef, state, 1);
  }
  assert(state.battle?.allyTarget?.selected === targetIdx, `could not select ally "${targetId}"`);
  return stepConfirmEdge(worldRef, state);
}

function findAttackSeed(worldRef: World, state: State, target: Grade): number {
  const battle = state.battle;
  if (battle === null) {
    throw new Error("skills-progression: expected active battle when searching RNG seed");
  }
  for (let seed = 1; seed < 5000; seed += 1) {
    const [grade] = rollAttackGrade(worldRef, { ...state, rng: seed }, battle, false);
    if (grade === target) return seed;
  }
  throw new Error(`skills-progression: no attack seed for ${target}`);
}

function stepConfirmEdge(worldRef: World, state: State): State {
  const pressed = step(worldRef, state, { ...blankInput(), confirm: true }, {
    textSpeed: "instant",
  }).state;
  return step(worldRef, pressed, blankInput(), { textSpeed: "instant" }).state;
}

function stepMoveY(worldRef: World, state: State, y: -1 | 1): State {
  const moved = step(worldRef, state, { ...blankInput(), move: { x: 0, y } }, {
    textSpeed: "instant",
  }).state;
  return step(worldRef, moved, blankInput(), { textSpeed: "instant" }).state;
}

function stepCancelEdge(worldRef: World, state: State): State {
  const cancelled = step(worldRef, state, { ...blankInput(), cancel: true }, {
    textSpeed: "instant",
  }).state;
  return step(worldRef, cancelled, blankInput(), { textSpeed: "instant" }).state;
}

function advanceToCommand(worldRef: World, initial: State): State {
  let state = initial;
  for (let guard = 0; guard < 1200 && state.battle !== null; guard += 1) {
    const battle = state.battle;
    if (battle.phase === "command" && battle.revealed >= battle.message.length) return state;
    state = stepConfirmEdge(worldRef, state);
  }
  throw new Error("timed out waiting for battle command phase");
}

function selectTopCommand(worldRef: World, initial: State, commandId: string): State {
  let state = initial;
  const cmds = battleCommands(worldRef, state);
  const targetIdx = cmds.findIndex((cmd) => cmd.id === commandId);
  assert(targetIdx >= 0, `top command "${commandId}" not found in [${cmds.map((c) => c.id)}]`);
  for (let guard = 0; guard < cmds.length + 2; guard += 1) {
    if (state.battle?.selected === targetIdx) break;
    state = stepMoveY(worldRef, state, 1);
  }
  assert(state.battle?.selected === targetIdx, `could not highlight command "${commandId}"`);
  return stepConfirmEdge(worldRef, state);
}

function openSkillTray(worldRef: World, initial: State): State {
  const opened = selectTopCommand(worldRef, initial, "skills");
  assert(opened.battle?.skillMenu === true, "skill tray did not open");
  return opened;
}

function chooseSkillInTray(
  worldRef: World,
  initial: State,
  skillId: string,
  targetGrade?: Grade,
): State {
  let state = initial;
  const view = battleView(worldRef, state);
  const items = view?.skillTray?.items ?? [];
  const targetIdx = items.findIndex((item) => item.id === skillId);
  assert(targetIdx >= 0, `skill "${skillId}" not found in tray [${items.map((i) => i.id)}]`);
  const item = items[targetIdx];
  assert(item !== undefined && !item.disabled, `skill "${skillId}" is unexpectedly disabled`);
  for (let guard = 0; guard < items.length + 2; guard += 1) {
    if (state.battle?.skillSelected === targetIdx) break;
    state = stepMoveY(worldRef, state, 1);
  }
  assert(state.battle?.skillSelected === targetIdx, `could not highlight skill "${skillId}"`);
  if (targetGrade !== undefined) {
    const seed = findAttackSeed(worldRef, state, targetGrade);
    state = { ...state, rng: seed };
  }
  return stepConfirmEdge(worldRef, state);
}

function finishBattleToOverworld(worldRef: World, initial: State): State {
  let state = initial;
  for (let guard = 0; guard < 400 && state.battle !== null; guard += 1) {
    state = stepConfirmEdge(worldRef, state);
  }
  assert(state.battle === null, "battle did not return to overworld after victory");
  return state;
}

function isActorId(value: string): value is ActorId {
  return value === "fae" || value === "sue" || value === "jordan" || value === "maddie";
}

function verifyLevelProgression(worldRef: World): State {
  let state = createState(worldRef, bayDuoFixture, 1);
  for (const actor of ACTORS) {
    assert(learnedSkillsForActor(worldRef, actor, 1).length === 0, `${actor} has Lv 1 skills`);
    assert(learnedSkillsForActor(worldRef, actor, 2).length === 0, `${actor} has Lv 2 skills`);
  }
  const lv1Battle = advanceToCommand(worldRef, state);
  const lv1Cmds = battleCommands(worldRef, lv1Battle).map((cmd) => cmd.id);
  assert(!lv1Cmds.includes("skills"), `Lv 1 Fae should not see Skills command (${lv1Cmds})`);

  const lv2Battle = advanceToCommand(worldRef, setAllLevels(worldRef, state, 2));
  const lv2Cmds = battleCommands(worldRef, lv2Battle).map((cmd) => cmd.id);
  assert(!lv2Cmds.includes("skills"), `Lv 2 Fae should not see Skills command (${lv2Cmds})`);

  const allUnlocked = new Set<string>();
  let prevLevel = 1;
  let lv11State: State = state;
  for (let targetLevel = 2; targetLevel <= 12; targetLevel += 1) {
    const nextState = setAllLevels(worldRef, state, targetLevel);
    const events = levelUpEvents(worldRef, state, nextState);
    assert(events.length === 4, `expected 4 level-up events at Lv ${targetLevel}`);
    for (const ev of events) {
      assert(ev.type === "level-up", "non level-up event emitted");
      if (ev.type !== "level-up") continue;
      assert(ev.from === prevLevel && ev.to === targetLevel, `bad range for ${ev.member}`);
      assert(isActorId(ev.member), `unexpected actor ${ev.member}`);
      if (!isActorId(ev.member)) continue;
      const learned = newlyLearnedSkills(worldRef, ev.member, ev.from, ev.to);
      const expected = EXPECTED_BY_ACTOR[ev.member]
        .filter((entry) => entry.level === targetLevel)
        .map((entry) => entry.id);
      const actual = learned.map((skill) => skill.id);
      assert(
        actual.length === expected.length && actual.every((id, idx) => id === expected[idx]),
        `${ev.member} at Lv ${targetLevel}: expected [${expected}], got [${actual}]`,
      );
      for (const skill of learned) allUnlocked.add(skill.id);
    }
    if (targetLevel === 11) lv11State = nextState;
    state = nextState;
    prevLevel = targetLevel;
  }

  assert(allUnlocked.size === 20, `expected 20 unlocked skills, got ${allUnlocked.size}`);
  assert(
    newlyLearnedSkills(worldRef, "jordan", 12, 13).length === 0,
    "unexpected skill past Lv 12",
  );
  const expectedSplit: Record<ActorId, { attacks: number; spells: number }> = {
    fae: { attacks: 1, spells: 4 },
    sue: { attacks: 2, spells: 3 },
    jordan: { attacks: 2, spells: 3 },
    maddie: { attacks: 2, spells: 3 },
  };
  for (const actor of ACTORS) {
    const learned = learnedSkillsForActor(worldRef, actor, 12);
    const attacks = learned.filter((s) => s.kind === "attack").length;
    const spells = learned.filter((s) => s.kind === "spell").length;
    const want = expectedSplit[actor];
    assert(
      learned.length === 5 && attacks === want.attacks && spells === want.spells,
      `${actor} kit mismatch (${attacks}a/${spells}s)`,
    );
  }
  return lv11State;
}

type SimSummary = {
  hash: string;
  mainTicks: number;
  aoeTicks: number;
  coinsGained: number;
  xpGained: number;
};

function runPrimaryBattle(worldRef: World, lv11State: State): {
  state: State;
  coinsGained: number;
  xpGained: number;
} {
  // At Lv 11 (thresholds[10]), all 4 party members have their full 4-skill kits and max MP is 9.
  let state: State = lv11State;
  assert(levelForXp(worldRef.levels, state.xp) === 11, "Fae not Lv 11");
  assert(maxMagic(worldRef, state) === 9, `expected 9 max MP, got ${maxMagic(worldRef, state)}`);

  const startCoins = state.coins;
  const startXp = state.xp;
  const startPupCalms = state.calms.pup ?? 0;
  const startCrabCalms = state.calms.crab ?? 0;

  // Turn 1 (Fae): Lullaby Glow (2 MP, RNG GREAT -> sleepy + calm, 9 -> 7 MP).
  state = advanceToCommand(worldRef, state);
  assert(battleView(worldRef, state)?.activeActor.id === "fae", "Turn 1 should be Fae");
  assert(battleCommands(worldRef, state).map((c) => c.id).includes("skills"), "missing Skills");
  state = openSkillTray(worldRef, state);
  state = chooseSkillInTray(worldRef, state, "skill:lullaby-glow", "great");
  const mpAfterT1 = currentMagic(worldRef, state);
  assert(mpAfterT1 === 7, `Turn 1 MP expected 7, got ${mpAfterT1}`);
  assert(state.battle?.phase === "result", "Lullaby Glow should resolve directly to result");
  assert(state.battle?.lastGrade === "great", "Turn 1 Lullaby Glow expected GREAT");
  assert(hasBattleStatus(state.battle?.statuses, "sleepy"), "Turn 1 expected sleepy status");
  const pupAfterT1 = state.battle?.foes?.[0]?.calm ?? 0;
  assert(pupAfterT1 > 0 && pupAfterT1 < 100, `unexpected Turn 1 pup calm ${pupAfterT1}`);

  // Turn 2 (Sue): Bubble Dome (2 MP, instant support -> bubbled + gentle calm, Sue's own MP -2).
  const sueMaxMp = maxMemberVitals(worldRef, state, "sue").magicMax;
  state = advanceToCommand(worldRef, state);
  assert(battleView(worldRef, state)?.activeActor.id === "sue", "Turn 2 should be Sue");
  state = openSkillTray(worldRef, state);
  state = chooseSkillInTray(worldRef, state, "skill:bubble-dome");
  assert(state.battle?.phase === "result", "Bubble Dome should resolve instantly to result");
  const sueMpAfterT2 = memberBattleMp(worldRef, state, "sue");
  assert(
    sueMpAfterT2 === sueMaxMp - 2,
    `Turn 2 Sue MP expected ${sueMaxMp - 2}, got ${sueMpAfterT2}`,
  );
  assert(currentMagic(worldRef, state) === 7, "Sue's spell should not spend Fae's MP");
  assert(hasBattleStatus(state.battle?.statuses, "bubbled"), "Turn 2 expected bubbled status");
  const pupAfterT2 = state.battle?.foes?.[0]?.calm ?? 0;
  assert(pupAfterT2 > pupAfterT1 && pupAfterT2 < 100, `unexpected Turn 2 pup calm ${pupAfterT2}`);

  // Turn 3 (Jordan): Acorn Lob (0 MP, RNG GREAT -> rest 1, soothes pup & clears statuses).
  const jordanMaxMp = maxMemberVitals(worldRef, state, "jordan").magicMax;
  state = advanceToCommand(worldRef, state);
  assert(battleView(worldRef, state)?.activeActor.id === "jordan", "Turn 3 should be Jordan");
  state = openSkillTray(worldRef, state);
  state = chooseSkillInTray(worldRef, state, "skill:acorn-lob", "great");
  assert(memberBattleMp(worldRef, state, "jordan") === jordanMaxMp, "Acorn Lob should spend 0 MP");
  assert(state.battle?.rest["skill:acorn-lob"] === 1, "Acorn Lob should set rest 1");
  assert(state.battle?.lastGrade === "great", "Turn 3 Acorn Lob expected GREAT");
  assert(state.battle?.foes?.[0]?.soothed === true, "Turn 3 should soothe pup");
  assert(
    state.battle?.foes?.[0]?.statuses === undefined,
    "Soothed pup should drop critter statuses",
  );

  // Turn 4 (Maddie): Double Pounce (0 MP, RNG GREAT -> distracted on crab + rest 1).
  const maddieMaxMp = maxMemberVitals(worldRef, state, "maddie").magicMax;
  state = advanceToCommand(worldRef, state);
  assert(battleView(worldRef, state)?.activeActor.id === "maddie", "Turn 4 should be Maddie");
  state = openSkillTray(worldRef, state);
  state = chooseSkillInTray(worldRef, state, "skill:double-pounce", "great");
  assert(
    memberBattleMp(worldRef, state, "maddie") === maddieMaxMp,
    "Double Pounce should spend 0 MP",
  );
  assert(state.battle?.rest["skill:double-pounce"] === 1, "Double Pounce should set rest 1");
  assert(state.battle?.rest["skill:acorn-lob"] === undefined, "Acorn Lob rest should tick off");
  assert(state.battle?.lastGrade === "great", "Turn 4 Double Pounce expected GREAT");
  assert(
    hasBattleStatus(state.battle?.statuses, "distracted") &&
      hasBattleStatus(state.battle?.foes?.[1]?.statuses, "distracted"),
    "Turn 4 expected distracted on crab",
  );
  const crabAfterT4 = state.battle?.foes?.[1]?.calm ?? 0;
  assert(crabAfterT4 > 0 && crabAfterT4 < 100, `unexpected Turn 4 crab calm ${crabAfterT4}`);

  // Turn 5 (Fae): Starlight Chorus (4 MP) -> RNG MISS -> 0 calm + half-MP refund (+2 -> 5).
  state = advanceToCommand(worldRef, state);
  assert(battleView(worldRef, state)?.activeActor.id === "fae", "Turn 5 should be Fae");
  state = openSkillTray(worldRef, state);
  state = chooseSkillInTray(worldRef, state, "skill:starlight-chorus", "miss");
  assert(state.battle?.rest["skill:double-pounce"] === undefined, "Double Pounce rest ticked off");
  assert(state.battle?.lastGrade === "miss", "Turn 5 Starlight Chorus expected MISS");
  assert(state.battle?.foes?.[1]?.calm === crabAfterT4, "missed spell should add 0 calm");
  assert(currentMagic(worldRef, state) === 5, "missed 4-MP spell should refund +2 MP (3 -> 5)");

  // Turn 6 (Sue): Recover (2 MP, sueMaxMp-2 -> sueMaxMp-4) heals via Ally Target without calming.
  state = advanceToCommand(worldRef, state);
  assert(battleView(worldRef, state)?.activeActor.id === "sue", "Turn 6 should be Sue");
  state = selectTopCommand(worldRef, state, "recover");
  assert(state.battle?.allyTarget !== undefined, "Turn 6 Recover should open ally target tray");
  state = confirmAllyTarget(worldRef, state, "fae");
  assert(
    memberBattleMp(worldRef, state, "sue") === sueMaxMp - 4,
    `Turn 6 Recover should spend 2 of Sue's MP (${sueMaxMp - 2} -> ${sueMaxMp - 4})`,
  );
  assert(state.battle?.foes?.[1]?.calm === crabAfterT4, "Recover should add 0 calm");

  // Turn 7 (Jordan): Verify Campfire Glow (3 MP) is disabled at 1 MP, cancel tray, eat Snack (+1).
  state = advanceToCommand(worldRef, state);
  assert(battleView(worldRef, state)?.activeActor.id === "jordan", "Turn 7 should be Jordan");
  if (state.battle !== null) {
    const lowJordan = applyBattleVitals(worldRef, state, state.battle, { jordan: { magic: 1 } });
    state = { ...lowJordan.state, battle: lowJordan.battle };
  }
  state = openSkillTray(worldRef, state);
  const campfireItem = battleView(worldRef, state)?.skillTray?.items.find(
    (item) => item.id === "skill:campfire-glow",
  );
  assert(
    campfireItem?.disabled === true && campfireItem.disabledReason === "Needs 3 MP",
    "Low-MP guard on Campfire Glow",
  );
  state = stepCancelEdge(worldRef, state);
  assert(state.battle?.skillMenu !== true, "Cancel should close skill tray");
  state = selectTopCommand(worldRef, state, "snack");
  assert(state.battle?.allyTarget !== undefined, "Turn 7 Snack should open ally target tray");
  state = confirmAllyTarget(worldRef, state, "jordan");
  assert(
    memberBattleMp(worldRef, state, "jordan") === 2,
    "Snack targeted at Jordan should restore +1 MP (1 -> 2)",
  );

  // Turn 8 (Maddie): Yarn Whirl (0 MP, RNG GREAT) finishes crab and wins the battle.
  state = advanceToCommand(worldRef, state);
  assert(battleView(worldRef, state)?.activeActor.id === "maddie", "Turn 8 should be Maddie");
  state = openSkillTray(worldRef, state);
  state = chooseSkillInTray(worldRef, state, "skill:yarn-whirl", "great");
  assert(state.battle?.lastGrade === "great", "Turn 8 Yarn Whirl expected GREAT");
  assert(state.battle?.foes?.[1]?.soothed === true, "Yarn Whirl should soothe crab");

  state = finishBattleToOverworld(worldRef, state);
  const coinsGained = state.coins - startCoins;
  const xpGained = state.xp - startXp;
  assert(coinsGained > 0, `expected positive coins, got ${coinsGained}`);
  assert(xpGained > 0, `expected positive XP, got ${xpGained}`);
  assert((state.calms.pup ?? 0) === startPupCalms + 1, "pup calm count did not increment");
  assert((state.calms.crab ?? 0) === startCrabCalms + 1, "crab calm count did not increment");
  return { state, coinsGained, xpGained };
}

function runMultiFoeAoeSweep(worldRef: World, lv11State: State): State {
  // Verify splash (Brush Flurry) + all-foe spell (Tide Wave) at Lv 11 (9 MP).
  let state = advanceToCommand(worldRef, lv11State);
  assert(maxMagic(worldRef, state) === 9, "Lv 11 max MP should be 9");
  state = openSkillTray(worldRef, state);
  state = chooseSkillInTray(worldRef, state, "skill:brush-flurry", "great");
  assert(state.battle?.rest["skill:brush-flurry"] === 1, "Brush Flurry should set rest 1");
  assert(state.battle?.lastGrade === "great", "Brush Flurry expected GREAT");
  const pupAfterBrush = state.battle?.foes?.[0]?.calm ?? 0;
  const crabAfterBrush = state.battle?.foes?.[1]?.calm ?? 0;
  assert(pupAfterBrush > 0 && crabAfterBrush > 0, "Brush Flurry should splash both foes");

  const sueAoeMaxMp = maxMemberVitals(worldRef, state, "sue").magicMax;
  state = advanceToCommand(worldRef, state);
  assert(battleView(worldRef, state)?.activeActor.id === "sue", "Turn 2 should be Sue");
  state = openSkillTray(worldRef, state);
  state = chooseSkillInTray(worldRef, state, "skill:tide-wave", "great");
  assert(
    memberBattleMp(worldRef, state, "sue") === sueAoeMaxMp - 3,
    `Tide Wave should spend 3 of Sue's MP (${sueAoeMaxMp} -> ${sueAoeMaxMp - 3})`,
  );
  assert(state.battle?.lastGrade === "great", "Tide Wave expected GREAT");
  assert(
    state.battle?.foes?.every((foe) => foe.calm > 0) === true,
    "Tide Wave should calm every foe",
  );
  // Finish remaining calm with Jordan's Comet Toss if still active.
  if (state.battle?.foes?.some((foe) => !foe.soothed)) {
    state = advanceToCommand(worldRef, state);
    state = openSkillTray(worldRef, state);
    state = chooseSkillInTray(worldRef, state, "skill:comet-toss", "great");
  }
  return finishBattleToOverworld(worldRef, state);
}

function runSkillsProgressionSim(): SimSummary {
  const lv11State = verifyLevelProgression(world);
  const primary = runPrimaryBattle(world, lv11State);
  const aoeState = runMultiFoeAoeSweep(world, lv11State);
  return {
    hash: stableHash({ primary: primary.state, aoe: aoeState }),
    mainTicks: primary.state.tick,
    aoeTicks: aoeState.tick,
    coinsGained: primary.coinsGained,
    xpGained: primary.xpGained,
  };
}

const first = runSkillsProgressionSim();
const second = runSkillsProgressionSim();
assert(first.hash === second.hash, `non-deterministic hash: ${first.hash} vs ${second.hash}`);

console.log(
  `skills-progression: 20 skills unlocked (staggered Lv 3-12), main=${first.mainTicks}t ` +
    `aoe=${first.aoeTicks}t (+${first.coinsGained}c +${first.xpGained}xp), ` +
    `deterministic (${first.hash})`,
);

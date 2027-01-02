import type { ActionFrame, Area, Event, Passage, State, World } from "./types";
import { badgeModifiers, hasEquippedBadge } from "./badges"; import { findRestSpot } from "./rest";
import { applyItemTags, purchaseSnack } from "./battle-assists";
import { activeBlessingEffects, effectiveWalkSpeed } from "./blessings";
import { critterSeesPlayer, isBehindFacing } from "./encounter";
import { advanceGardenOnCalm, advanceGardenOnChapter, totalCalmsCount } from "./garden";
import { runInk, storyHasKnot } from "./ink"; import { stepArcade } from "./arcade";
import { findLullabyFluteSpot } from "./heart-to-hearts"; import type { CozyWeatherMode } from
  "./weather"; import { closestPointOnPolygon, distanceToPolygon, pointInPolygon, resolveCollision,
  resolveMove } from "./geometry"; import { BOSS_SET_PIECES, battleParty, bossesCalmedCount,
  calmedFact, faeBox, haltedParty, hiddenFraction, npcVisible, orderPartyContent, orderPartyIds,
  orderPartyMembers, partyCommand, partyLeader, partySlots, restingParty, spawnParty, stepParty,
  syncParty, visibleFollowerSlot } from "./party"; import { battleFoe, inkFacts, presentCritters,
  rollWild, sendHome, stepWild, touchingCritter } from "./roam";
import { targetInteractable } from "./roam-reach";
import {
  levelUpVitals, partyRestHealTotals, restoreFullVitals, restoreMemberFullVitals,
} from "./vitals";
import { CALM_HOOK, activeBattleActor, addTreat, battleCommands, battleTurnRoster, battleView,
  consumeTreat, purchaseTreat, revealCharacters, startBattle, startFormationBattle, stepBattle,
  tryToolFirstStrike, totalTreatCount, type TextSpeed } from "./battle";
import { findTriggeredCutscene, resumeCutsceneAfterDialogue, startCutscene,
  stepCutscene } from "./cutscene"; export { CUTSCENE_SKIP_HOLD_TICKS, cutsceneSpriteIds,
  cutsceneView, findTriggeredCutscene, isCutsceneSeen, startCutscene, stepCutscene } from
  "./cutscene"; import { clearPlaygroundState, resolvePlaygroundStoryTrigger,
  stepPlaygroundActivity, tryPlaygroundConfirm, trySeesawAutoBoard } from "./playground";
import { clearPuzzleArea, resolveOverworldMove, shutIn, stepPuzzleIntercept, stepPuzzles,
  triggerLasso, tryPuzzleConfirm } from "./puzzles"; import { steerPush } from "./puzzles-push";
import { FLUTE_KNOT, afterArrival, dialogueState,
  dialogueStep, openTalk, openTalkForCutscene, respawnAtSafeSpot, startDialogue } from
  "./sim-dialogue"; import { blankInput, createState, levelUpEvents, moveDirection, npcFacing,
  solidArea, stableHash, triggerLock } from "./sim-state"; import { gardenDewBonusForWeather } from
  "./weather-effects";
export { BOSS_SET_PIECES, CALM_HOOK, FLUTE_KNOT, activeBattleActor, addTreat, battleCommands,
  battleFoe, battleParty, battleTurnRoster, battleView, blankInput, bossesCalmedCount, calmedFact,
  closestPointOnPolygon, consumeTreat, createState, critterSeesPlayer, distanceToPolygon, faeBox,
  hiddenFraction, inkFacts, isBehindFacing, levelUpEvents, npcFacing, npcVisible,
  orderPartyContent, orderPartyIds, orderPartyMembers, partyCommand, partyLeader, partySlots,
  pointInPolygon, presentCritters, purchaseSnack, purchaseTreat, resolveCollision, resolveMove,
  respawnAtSafeSpot, revealCharacters, rollWild, stableHash, startBattle, startDialogue,
  startFormationBattle, stepBattle, stepParty, stepWild, syncParty, targetInteractable,
  totalTreatCount, touchingCritter, visibleFollowerSlot, type TextSpeed };
/** How long a swing on the lasso lasts, from the push off to the landing. */
export const SWING_TICKS = 54;
/** How long everybody takes over the stepping stones, and a ride to pull away from its stop. */
export const HOP_TICKS = 84;
export const RIDE_TICKS = 84;
const PASSAGE_TICKS: Readonly<Record<Passage, number>> = {
  swing: SWING_TICKS, hop: HOP_TICKS, ride: RIDE_TICKS,
};
/** Puts Fae and her friends back at the door of the area they are in. */
function respawnInside(world: World, state: State, area: Area, input: ActionFrame): State {
  const [spawnId, spawn] = Object.entries(area.spawns)[0] ?? [];
  if (spawnId === undefined || spawn === undefined) return state;
  return { ...state, tick: state.tick + 1, previousInput: { ...input },
    player: { x: spawn.x, y: spawn.y }, facing: spawn.facing,
    motion: { ...state.motion, moving: false },
    party: spawnParty(world, state.ink, area, spawn, state.party.map((m) => m.id), state.party) };
}
export type StepOptions = {
  /** A new level adds its heart without filling the rest. Recordings heal as they always did. */
  keepHearts?: boolean; gentleTiming?: boolean; textSpeed?: TextSpeed; cutscenes?: boolean;
  weatherMode?: CozyWeatherMode; bossSignatureChecks?: boolean; settleChoices?: boolean };
function stepTick(world: World, state: State, input: ActionFrame, gentleTiming: boolean,
  textSpeed: TextSpeed | undefined, weatherMode: CozyWeatherMode, bossSignatureChecks: boolean,
  settle: boolean): { state: State; events: Event[] } {
  if (state.finale === "credits") return { state: { ...state, tick: state.tick + 1,
    previousInput: { ...input }, motion: { ...state.motion, moving: false },
    party: restingParty(state.party) }, events: [] };
  const area = world.areas[state.area];
  if (area === undefined) throw new Error(`Unknown state area: ${state.area}`);
  if (state.battle !== null) return { state: stepBattle(world, state, input, gentleTiming,
    textSpeed, weatherMode, bossSignatureChecks, settle), events: [] };
  if (state.arcade !== null) {
    const nextBase = { ...state, tick: state.tick + 1, previousInput: { ...input },
      motion: { ...state.motion, moving: false }, party: restingParty(state.party) },
      s = stepArcade(world, state, input, gentleTiming, weatherMode);
    return { state: { ...nextBase, arcade: s.arcade, prizes: s.prizes, tickets: s.tickets,
      snacks: s.snacks, ...(s.coins === undefined ? {} : { coins: s.coins }),
      ...(s.rng === undefined ? {} : { rng: s.rng }),
      ...(s.caughtFish === undefined ? {} : { caughtFish: s.caughtFish }) }, events: [] };
  }
  if (state.dialogue !== null) {
    const res = dialogueStep(world, state, input, textSpeed, gentleTiming, settle);
    return res.state.dialogue === null && res.state.cutscene?.dialogueWaiting === true
      ? { state: resumeCutsceneAfterDialogue(world, res.state), events: res.events } : res;
  }
  if (state.cutscene !== undefined) return stepCutscene(world, state, input,
    (w, s, knot) => openTalkForCutscene(w, s, knot));
  const menuEdge = input.menu && !state.previousInput.menu,
    cancelEdge = input.cancel && !state.previousInput.cancel,
    lanternEdge = input.lantern === true && state.previousInput.lantern !== true,
    fluteEdge = input.flute === true && state.previousInput.flute !== true,
    lassoEdge = input.lasso === true && state.previousInput.lasso !== true;
  if (state.journalOpen) return { state: { ...state, tick: state.tick + 1,
    journalOpen: !(cancelEdge || menuEdge), previousInput: { ...input },
    party: restingParty(state.party), motion: { ...state.motion, moving: false } }, events: [] };
  if (state.playground?.active !== undefined && state.transition === null) {
    const solid = solidArea(world, state, area),
      stepped = stepPlaygroundActivity(world, area, solid, state, input);
    if (stepped !== undefined) {
      const hit = resolvePlaygroundStoryTrigger(world, solid, state, stepped, input,
        (k) => storyHasKnot(world.story, k));
      return { state: hit === undefined ? stepped : openTalk(world, hit.state, input, hit.knot),
        events: [] };
    }
  }
  const pending = state.puzzleArea?.pendingKnot;
  if (pending !== undefined && state.puzzleArea?.fluteWheel === undefined &&
      state.transition === null) {
    const { pendingKnot: _opened, ...puzzleArea } = state.puzzleArea ?? {};
    return { state: openTalk(world, { ...state, puzzleArea }, input, pending), events: [] };
  }
  // Only an old save can be on the wrong side of a gate.
  if (state.transition === null && shutIn(world, state, area)) {
    return { state: respawnInside(world, state, area, input), events: [] };
  }
  const activePuzzleLock = state.puzzleArea?.fluteWheel !== undefined ||
    state.puzzleArea?.lasso?.kind === "swing";
  if (!activePuzzleLock && state.finale === null && state.transition === null) {
    if (lanternEdge && !state.lantern && world.storyVariable(state.ink, "has_lantern") === true) {
      const strike = tryToolFirstStrike(world, state, area, input, "lantern", textSpeed);
      if (strike !== undefined) return strike;
    }
    if (lassoEdge && state.puzzleArea?.lasso === undefined &&
        world.storyVariable(state.ink, "has_lasso") === true) {
      const res = area.puzzles === undefined ? undefined
        : triggerLasso(world, area, (id) => solidArea(world, state, area, id), state, input);
      if (res !== undefined && res.puzzleArea?.lasso?.kind !== "miss") return { state: res,
        events: [] };
      const strike = tryToolFirstStrike(world, state, area, input, "lasso", textSpeed);
      if (strike !== undefined) return strike;
    }
  }
  const intercepted = stepPuzzleIntercept(world, area,
    (s, id) => solidArea(world, s, area, id), state, input);
  if (intercepted !== undefined) return { state: intercepted, events: [] };
  if (fluteEdge && state.finale === null && state.transition === null &&
      world.storyVariable(state.ink, "has_flute") === true) {
    const lullaby = findLullabyFluteSpot(world, state);
    if (lullaby !== undefined && storyHasKnot(world.story, lullaby.knot)) return { state:
      openTalk(world, state, input, lullaby.knot), events: [] };
    const strike = tryToolFirstStrike(world, state, area, input, "flute", textSpeed);
    if (strike !== undefined) return strike;
    if (storyHasKnot(world.story, FLUTE_KNOT)) return { state:
      openTalk(world, state, input, FLUTE_KNOT), events: [] };
  }
  if (menuEdge && state.transition === null) return { state: { ...state, tick: state.tick + 1,
    journalOpen: true, previousInput: { ...input }, motion: { ...state.motion, moving: false },
    party: restingParty(state.party) }, events: [] };
  if (state.transition !== null) {
    const transition = state.transition, elapsed = transition.elapsed + 1,
      held = moveDirection(input.move),
      seen = transition.by === "swing" || transition.by === "hop",
      limit = transition.by === undefined || transition.phase === "in"
        ? world.tunables.doorFadeTicks : PASSAGE_TICKS[transition.by];
    if (transition.phase === "out" && elapsed >= limit) {
      const targetArea = world.areas[transition.target.area];
      if (targetArea === undefined) throw new Error("Unknown transition area");
      const spawn = targetArea.spawns[transition.target.spawn];
      if (spawn === undefined) throw new Error("Unknown transition spawn");
      const arrived: State = clearPlaygroundState(clearPuzzleArea({
        ...state, tick: state.tick + 1, area: targetArea.id,
        player: { x: spawn.x, y: spawn.y }, facing: spawn.facing,
        previousInput: { ...input }, motion: { ...state.motion, moving: false },
        transition: seen ? null : {
          target: transition.target, phase: "in", elapsed: 0,
          ...(transition.by === undefined ? {} : { by: transition.by }),
          ...(transition.tone === undefined ? {} : { tone: transition.tone }) },
        party: spawnParty(
          world, state.ink, targetArea, spawn, state.party.map((m) => m.id), state.party),
        safeSpot: { area: targetArea.id, spawn: transition.target.spawn },
        backLink: held === undefined ? undefined : { area: state.area, direction: held },
      }));
      const revealed = afterArrival(world, arrived);
      return { state: { ...revealed, ...rollWild(world, revealed, targetArea) }, events: [] };
    }
    return { state: { ...state, tick: state.tick + 1, previousInput: { ...input },
      motion: { ...state.motion, moving: false },
      transition: transition.phase === "in" && elapsed >= limit ? null : { ...transition, elapsed },
      backLink: state.backLink?.direction === held ? state.backLink : undefined }, events: [] };
  }
  let restHealEvent: Extract<Event, { type: "rest-heal" }> | null = null;
  if (input.confirm && !state.previousInput.confirm) {
    const target = targetInteractable(world, state);
    if (target !== undefined && target.knot !== undefined)
      return { state: openTalk(world, state, input, target.knot), events: [] };
    const puzzleConfirm = tryPuzzleConfirm(world, area, state, input);
    if (puzzleConfirm !== undefined) return { state: puzzleConfirm, events: [] };
    const pgConfirm = tryPlaygroundConfirm(world, area, solidArea(world, state, area), state,
      input);
    if (pgConfirm !== undefined) return { state: pgConfirm, events: [] };
    const restSpot = target === undefined ? findRestSpot(world, state) : null;
    if (restSpot !== null) {
      const totals = partyRestHealTotals(world, state);
      if (totals.needsHeal) restHealEvent = { type: "rest-heal", spotId: restSpot.id,
        restoredLife: totals.restoredLife, restoredMagic: totals.restoredMagic };
    }
  }
  const solid = solidArea(world, state, area),
    speedBonus = activeBlessingEffects(world, state).overworldSpeedBonus,
    badgeSpeed = hasEquippedBadge(state, "swift-sneakers")
      ? badgeModifiers(world, state).walkSpeedMultiplier : 1,
    walkPerTick = (effectiveWalkSpeed(world.tunables.walkSpeed, speedBonus) * badgeSpeed) / 60,
    walk = steerPush(world, area, state, input.move, walkPerTick),
    player = resolveOverworldMove(state.player, walk, walkPerTick, solid,
      world.tunables.playerRadius), dx = player.x - state.player.x, dy = player.y - state.player.y,
    displacement = Math.sqrt(dx * dx + dy * dy), moved = stepWild(world, state, area, player, true);
  let facing = state.facing;
  if (Math.abs(input.move.x) >= Math.abs(input.move.y) && input.move.x !== 0)
    facing = input.move.x < 0 ? "left" : "right";
  else if (input.move.y !== 0) facing = input.move.y < 0 ? "up" : "down";
  const events: Event[] = [];
  for (const button of ["confirm", "cancel", "menu"] as const)
    if (input[button] && !state.previousInput[button]) events.push({ type: "button", button });
  if (restHealEvent !== null) events.push(restHealEvent);
  const backLink = state.backLink?.direction === moveDirection(input.move)
      ? state.backLink : undefined,
    trigger = area.triggers.find((item) => !pointInPolygon(state.player, item.polygon) &&
      pointInPolygon(player, item.polygon) && item.target.area !== backLink?.area),
    locked = triggerLock(world, state, trigger), door = locked === undefined ? trigger : undefined,
    knock = locked === undefined ? undefined : { knot: locked.knot,
      result: runInk(world.story, state.ink, { type: "start", knot: locked.knot },
        inkFacts(world, state)) },
    baseState = restHealEvent !== null ? restoreFullVitals(state) : state,
    touched = touchingCritter(world, baseState, moved.wild, player),
    wildTouch = touched?.wildTouch, critter = touched?.critter;
  if (critter !== undefined) {
    const battle = startBattle(world, baseState, critter, wildTouch, player, textSpeed);
    return { state: { ...baseState, tick: baseState.tick + 1, previousInput: { ...input },
      ...(wildTouch === undefined ? {} : { player }),
      wild: moved.wild.map((item) =>
        item === wildTouch ? sendHome(world, area, item, false) : item),
      rng: moved.rng, battle, motion: { ...baseState.motion, moving: false } }, events };
  }
  const party = trigger === undefined
      ? stepParty(world, solid, baseState, player, displacement > 0.0001)
      : haltedParty(baseState.party),
    nextState: State = { ...baseState, tick: baseState.tick + 1, player, facing,
      previousInput: { ...input }, motion: { distance: baseState.motion.distance + displacement,
        moving: trigger === undefined && displacement > 0.0001 },
      transition: door === undefined ? null : { target: door.target, phase: "out", elapsed: 0 },
      ink: knock === undefined ? baseState.ink : knock.result.ink,
      dialogue: knock === undefined ? baseState.dialogue : dialogueState(knock.knot, knock.result),
      party, wild: moved.wild, rng: moved.rng, backLink },
    afterPuzzles = trigger === undefined &&
      (area.puzzles !== undefined || nextState.puzzleArea !== undefined)
      ? stepPuzzles(world, area, (id) => solidArea(world, nextState, area, id), nextState, input)
      : nextState,
    resolvedState = trigger === undefined && knock === undefined && area.playground !== undefined
      ? (trySeesawAutoBoard(world, area, solid, afterPuzzles, input) ?? afterPuzzles)
      : afterPuzzles;
  return { state: knock === undefined ? resolvedState
    : applyItemTags(world, resolvedState, knock.result.line?.tags ?? []), events };
}
export function step(world: World, state: State, input: ActionFrame,
  options?: StepOptions): { state: State; events: Event[] } {
  const weatherMode = options?.weatherMode ?? "clear",
    result = stepTick(world, state, input, options?.gentleTiming === true, options?.textSpeed,
      weatherMode, options?.bossSignatureChecks === true, options?.settleChoices === true),
    synced = syncParty(world, result.state),
    joined = options?.textSpeed === "instant" && synced.dialogue !== null
      ? { ...synced, dialogue: { ...synced.dialogue, revealed: synced.dialogue.text.length } }
      : synced,
    staged = options?.cutscenes === true && joined.cutscene === undefined ? (() => {
      const triggered = findTriggeredCutscene(world, state, joined);
      if (triggered === undefined) return joined;
      const base = triggered.trigger?.kind === "before-knot"
        ? { ...joined, dialogue: null, ink: state.ink } : joined;
      return startCutscene(world, base, triggered.id);
    })() : joined,
    calmsDelta = totalCalmsCount(staged) - totalCalmsCount(state),
    afterCalmGarden = calmsDelta > 0 && staged.garden !== undefined
      ? advanceGardenOnCalm(world.garden, staged, calmsDelta,
        gardenDewBonusForWeather(staged.tick, weatherMode)) : staged,
    afterGarden = afterCalmGarden.garden !== undefined
      ? advanceGardenOnChapter(world, afterCalmGarden) : afterCalmGarden,
    levelUps = levelUpEvents(world, state, afterGarden);
  let post = afterGarden;
  for (const ev of levelUps)
    if (ev.type === "level-up") post = options?.keepHearts === true
      ? levelUpVitals(world, post, ev.member, ev.from, ev.to)
      : restoreMemberFullVitals(post, ev.member);
  return { state: post, events: [...result.events, ...levelUps] }; }

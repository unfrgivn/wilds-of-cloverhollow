import type { ActionFrame, Event, State, World } from "./types";
import { badgeModifiers, hasEquippedBadge } from "./badges";
import { applyItemTags, purchaseSnack } from "./battle-assists";
import { activeBlessingEffects, effectiveWalkSpeed } from "./blessings";
import { critterSeesPlayer, isBehindFacing } from "./encounter";
import { advanceGardenOnCalm, advanceGardenOnChapter, totalCalmsCount } from "./garden";
import { runInk, storyHasKnot } from "./ink";
import { findLullabyFluteSpot } from "./heart-to-hearts";
import {
  closestPointOnPolygon, distanceToPolygon, pointInPolygon, resolveCollision, resolveMove,
} from "./geometry";
import {
  BOSS_SET_PIECES, battleParty, bossesCalmedCount, calmedFact, faeBox, haltedParty,
  hiddenFraction, npcVisible, orderPartyContent, orderPartyIds, orderPartyMembers, partyCommand,
  partyLeader, partySlots, restingParty, spawnParty, stepParty, syncParty, visibleFollowerSlot,
} from "./party";
import {
  battleFoe, inkFacts, presentCritters, rollWild, sendHome, stepWild, targetInteractable,
  touchingCritter,
} from "./roam";
import { findRestSpot } from "./rest";
import { partyRestHealTotals, restoreFullVitals, restoreMemberFullVitals } from "./vitals";
import {
  CALM_HOOK, activeBattleActor, addTreat, battleCommands, battleTurnRoster, battleView,
  consumeTreat, purchaseTreat, revealCharacters, startBattle, startFormationBattle, stepBattle,
  tryToolFirstStrike, totalTreatCount, type TextSpeed,
} from "./battle";
import { stepArcade } from "./arcade";
import {
  findTriggeredCutscene, resumeCutsceneAfterDialogue, startCutscene, stepCutscene,
} from "./cutscene";
export {
  CUTSCENE_SKIP_HOLD_TICKS, cutsceneSpriteIds, cutsceneView, findTriggeredCutscene,
  isCutsceneSeen, startCutscene, stepCutscene,
} from "./cutscene";
import {
  clearPlaygroundState, resolvePlaygroundStoryTrigger, stepPlaygroundActivity,
  tryPlaygroundConfirm, trySeesawAutoBoard,
} from "./playground";
import {
  clearPuzzleArea, resolveOverworldMove, stepPuzzleIntercept, stepPuzzles, triggerLasso,
  tryPuzzleConfirm,
} from "./puzzles";
import {
  FLUTE_KNOT, afterArrival, dialogueState, dialogueStep, openTalk, openTalkForCutscene,
  respawnAtSafeSpot, startDialogue,
} from "./sim-dialogue";
import {
  blankInput, createState, levelUpEvents, moveDirection, npcFacing, solidArea, stableHash,
} from "./sim-state";
import type { CozyWeatherMode } from "./weather";
import { gardenDewBonusForWeather } from "./weather-effects";

export {
  BOSS_SET_PIECES, CALM_HOOK, FLUTE_KNOT, activeBattleActor, addTreat, battleCommands, battleFoe,
  battleParty, battleTurnRoster, battleView, blankInput, bossesCalmedCount, calmedFact,
  closestPointOnPolygon, consumeTreat, createState, critterSeesPlayer, distanceToPolygon, faeBox,
  hiddenFraction, inkFacts, isBehindFacing, levelUpEvents, npcFacing, npcVisible,
  orderPartyContent, orderPartyIds, orderPartyMembers, partyCommand, partyLeader, partySlots,
  pointInPolygon, presentCritters, purchaseSnack, purchaseTreat, resolveCollision, resolveMove,
  respawnAtSafeSpot, revealCharacters, rollWild, stableHash, startBattle, startDialogue,
  startFormationBattle, stepBattle, stepParty, stepWild, syncParty, targetInteractable,
  totalTreatCount, touchingCritter, visibleFollowerSlot, type TextSpeed,
};
export type StepOptions = {
  gentleTiming?: boolean; textSpeed?: TextSpeed; cutscenes?: boolean;
  weatherMode?: CozyWeatherMode; bossSignatureChecks?: boolean;
};

function stepTick(
  world: World,
  state: State,
  input: ActionFrame,
  gentleTiming: boolean,
  textSpeed: TextSpeed | undefined,
  weatherMode: CozyWeatherMode,
  bossSignatureChecks: boolean,
): { state: State; events: Event[] } {
  if (state.finale === "credits")
    return {
      state: {
        ...state,
        tick: state.tick + 1,
        previousInput: { ...input },
        motion: { ...state.motion, moving: false },
        party: restingParty(state.party),
      },
      events: [],
    };
  const area = world.areas[state.area];
  if (area === undefined) throw new Error(`Unknown state area: ${state.area}`);
  if (state.battle !== null)
    return {
      state: stepBattle(
        world, state, input, gentleTiming, textSpeed, weatherMode, bossSignatureChecks,
      ),
      events: [],
    };
  if (state.arcade !== null) {
    const nextBase = { ...state, tick: state.tick + 1, previousInput: { ...input },
      motion: { ...state.motion, moving: false }, party: restingParty(state.party) };
    const stepped = stepArcade(world, state, input, gentleTiming, weatherMode);
    return {
      state: {
        ...nextBase,
        arcade: stepped.arcade,
        prizes: stepped.prizes,
        tickets: stepped.tickets,
        snacks: stepped.snacks,
        ...(stepped.coins === undefined ? {} : { coins: stepped.coins }),
        ...(stepped.rng === undefined ? {} : { rng: stepped.rng }),
        ...(stepped.caughtFish === undefined ? {} : { caughtFish: stepped.caughtFish }),
      },
      events: [],
    };
  }
  if (state.dialogue !== null) {
    const res = dialogueStep(world, state, input, textSpeed, gentleTiming);
    if (res.state.dialogue === null && res.state.cutscene?.dialogueWaiting === true) {
      return { state: resumeCutsceneAfterDialogue(world, res.state), events: res.events };
    }
    return res;
  }
  if (state.cutscene !== undefined) {
    return stepCutscene(world, state, input, (w, s, knot) => openTalkForCutscene(w, s, knot));
  }
  const menuEdge = input.menu && !state.previousInput.menu;
  const cancelEdge = input.cancel && !state.previousInput.cancel;
  const lanternEdge = input.lantern === true && state.previousInput.lantern !== true;
  const fluteEdge = input.flute === true && state.previousInput.flute !== true;
  const lassoEdge = input.lasso === true && state.previousInput.lasso !== true;
  if (state.journalOpen) {
    return {
      state: {
        ...state,
        tick: state.tick + 1,
        journalOpen: cancelEdge || menuEdge ? false : true,
        previousInput: { ...input },
        party: restingParty(state.party),
        motion: { ...state.motion, moving: false },
      },
      events: [],
    };
  }
  if (state.playground?.active !== undefined && state.transition === null) {
    const solid = solidArea(world, state, area);
    const stepped = stepPlaygroundActivity(world, area, solid, state, input);
    if (stepped !== undefined) {
      const hit = resolvePlaygroundStoryTrigger(
        world, solid, state, stepped, input, (k) => storyHasKnot(world.story, k),
      );
      const next = hit === undefined ? stepped : openTalk(world, hit.state, input, hit.knot);
      return { state: next, events: [] };
    }
  }
  const activePuzzleLock =
    state.puzzleArea?.fluteWheel !== undefined || state.puzzleArea?.lasso?.kind === "swing";
  if (!activePuzzleLock && state.finale === null && state.transition === null) {
    if (lanternEdge && !state.lantern && world.storyVariable(state.ink, "has_lantern") === true) {
      const strike = tryToolFirstStrike(world, state, area, input, "lantern", textSpeed);
      if (strike !== undefined) return strike;
    }
    if (lassoEdge && state.puzzleArea?.lasso === undefined &&
        world.storyVariable(state.ink, "has_lasso") === true) {
      const puzzleResult = area.puzzles === undefined
        ? undefined
        : triggerLasso(world, area, (id) => solidArea(world, state, area, id), state, input);
      if (puzzleResult !== undefined && puzzleResult.puzzleArea?.lasso?.kind !== "miss") {
        return { state: puzzleResult, events: [] };
      }
      const strike = tryToolFirstStrike(world, state, area, input, "lasso", textSpeed);
      if (strike !== undefined) return strike;
    }
  }
  const intercepted = stepPuzzleIntercept(
    world, area, (s, id) => solidArea(world, s, area, id), state, input,
  );
  if (intercepted !== undefined) return { state: intercepted, events: [] };
  if (fluteEdge && state.finale === null && state.transition === null &&
      world.storyVariable(state.ink, "has_flute") === true) {
    const lullaby = findLullabyFluteSpot(world, state);
    if (lullaby !== undefined && storyHasKnot(world.story, lullaby.knot))
      return { state: openTalk(world, state, input, lullaby.knot), events: [] };
    const strike = tryToolFirstStrike(world, state, area, input, "flute", textSpeed);
    if (strike !== undefined) return strike;
    if (storyHasKnot(world.story, FLUTE_KNOT))
      return { state: openTalk(world, state, input, FLUTE_KNOT), events: [] };
  }
  if (menuEdge && state.transition === null) {
    return {
      state: {
        ...state,
        tick: state.tick + 1,
        journalOpen: true,
        previousInput: { ...input },
        motion: { ...state.motion, moving: false },
        party: restingParty(state.party),
      },
      events: [],
    };
  }
  if (state.transition !== null) {
    const transition = state.transition;
    const elapsed = transition.elapsed + 1;
    const held = moveDirection(input.move);
    const limit = world.tunables.doorFadeTicks;
    if (transition.phase === "out" && elapsed >= limit) {
      const targetArea = world.areas[transition.target.area];
      if (targetArea === undefined) throw new Error("Unknown transition area");
      const spawn = targetArea.spawns[transition.target.spawn];
      if (spawn === undefined) throw new Error("Unknown transition spawn");
      const arrived: State = clearPlaygroundState(clearPuzzleArea({
        ...state,
        tick: state.tick + 1,
        area: targetArea.id,
        player: { x: spawn.x, y: spawn.y },
        facing: spawn.facing,
        previousInput: { ...input },
        motion: { ...state.motion, moving: false },
        transition: {
          target: transition.target,
          phase: "in",
          elapsed: 0,
          ...(transition.tone === undefined ? {} : { tone: transition.tone }),
        },
        party: spawnParty(
          world,
          state.ink,
          targetArea,
          spawn,
          state.party.map((member) => member.id),
          state.party,
        ),
        safeSpot: { area: targetArea.id, spawn: transition.target.spawn },
        backLink: held === undefined ? undefined : { area: state.area, direction: held },
      }));
      // Every arrival rolls the area's critters fresh (a rest arrives too).
      const revealed = afterArrival(world, arrived);
      return { state: { ...revealed, ...rollWild(world, revealed, targetArea) }, events: [] };
    }
    return {
      state: {
        ...state,
        tick: state.tick + 1,
        previousInput: { ...input },
        motion: { ...state.motion, moving: false },
        transition:
          transition.phase === "in" && elapsed >= limit
            ? null
            : { ...transition, elapsed },
        backLink: state.backLink?.direction === held ? state.backLink : undefined,
      },
      events: [],
    };
  }
  let restHealEvent: Extract<Event, { type: "rest-heal" }> | null = null;
  if (input.confirm && !state.previousInput.confirm) {
    const target = targetInteractable(world, state);
    if (target !== undefined && target.knot !== undefined)
      return { state: openTalk(world, state, input, target.knot), events: [] };
    const puzzleConfirm = tryPuzzleConfirm(world, area, state, input);
    if (puzzleConfirm !== undefined) return { state: puzzleConfirm, events: [] };
    const pgConfirm = tryPlaygroundConfirm(
      world, area, solidArea(world, state, area), state, input,
    );
    if (pgConfirm !== undefined) return { state: pgConfirm, events: [] };
    if (target === undefined) {
      const restSpot = findRestSpot(world, state);
      if (restSpot !== null) {
        const totals = partyRestHealTotals(world, state);
        if (totals.needsHeal) {
          restHealEvent = {
            type: "rest-heal",
            spotId: restSpot.id,
            restoredLife: totals.restoredLife,
            restoredMagic: totals.restoredMagic,
          };
        }
      }
    }
  }
  // People who are there are solid, for Fae and for her party alike.
  const solid = solidArea(world, state, area);
  const speedBonus = activeBlessingEffects(world, state).overworldSpeedBonus;
  const badgeSpeed = hasEquippedBadge(state, "swift-sneakers")
    ? badgeModifiers(world, state).walkSpeedMultiplier
    : 1;
  const walkPerTick =
    (effectiveWalkSpeed(world.tunables.walkSpeed, speedBonus) * badgeSpeed) / 60;
  const player = resolveOverworldMove(
    state.player, input.move, walkPerTick, solid, world.tunables.playerRadius,
  );
  const displacementX = player.x - state.player.x;
  const displacementY = player.y - state.player.y;
  const displacement = Math.sqrt(displacementX * displacementX + displacementY * displacementY);
  const moved = stepWild(world, state, area, player, true);
  let facing = state.facing;
  if (Math.abs(input.move.x) >= Math.abs(input.move.y) && input.move.x !== 0)
    facing = input.move.x < 0 ? "left" : "right";
  else if (input.move.y !== 0) facing = input.move.y < 0 ? "up" : "down";
  const events: Event[] = [];
  for (const button of ["confirm", "cancel", "menu"] as const) {
    if (input[button] && !state.previousInput[button])
      events.push({ type: "button", button });
  }
  if (restHealEvent !== null) events.push(restHealEvent);
  // The back-link rule (spec 6): after Fae arrives through a door, the way
  // straight back to where she came from stays shut while she keeps holding
  // the direction she arrived holding; letting go or turning opens it again.
  const backLink = state.backLink?.direction === moveDirection(input.move)
    ? state.backLink
    : undefined;
  const trigger = area.triggers.find(
    (item) =>
      !pointInPolygon(state.player, item.polygon) &&
      pointInPolygon(player, item.polygon) &&
      item.target.area !== backLink?.area,
  );
  // A door that needs a story variable (spec 6): while the variable isn't
  // true, crossing in plays its knot instead of leaving. Fae still steps into
  // the doorway, so the outside-to-inside rule plays it again only after she
  // steps out and back in.
  const locked =
    trigger?.requires !== undefined &&
    world.storyVariable(state.ink, trigger.requires.variable) !== true
      ? trigger.requires
      : undefined;
  const door = locked === undefined ? trigger : undefined;
  const knock =
    locked === undefined
      ? undefined
      : {
          knot: locked.knot,
          result: runInk(
            world.story,
            state.ink,
            { type: "start", knot: locked.knot },
            inkFacts(world, state),
          ),
        };
  const baseState = restHealEvent !== null ? restoreFullVitals(state) : state;
  const touched = touchingCritter(world, baseState, moved.wild, player);
  const wildTouch = touched?.wildTouch;
  const critter = touched?.critter;
  if (critter !== undefined) {
    const battle = startBattle(world, baseState, critter, wildTouch, player, textSpeed);
    // A recurring critter met Fae where it stood; a set piece keeps her
    // on the tick before she reached it.
    return {
      state: {
        ...baseState,
        tick: baseState.tick + 1,
        previousInput: { ...input },
        ...(wildTouch === undefined ? {} : { player }),
        wild: moved.wild.map((item) =>
          item === wildTouch ? sendHome(world, area, item, false) : item),
        rng: moved.rng,
        battle,
        motion: { ...baseState.motion, moving: false },
      },
      events,
    };
  }
  const party =
    trigger === undefined
      ? stepParty(world, solid, baseState, player, displacement > 0.0001)
      : haltedParty(baseState.party);
  const nextState: State = {
      ...baseState,
      tick: baseState.tick + 1,
      player,
      facing,
      previousInput: { ...input },
      motion: {
        distance: baseState.motion.distance + displacement,
        moving: trigger === undefined && displacement > 0.0001,
      },
      transition:
        door === undefined
          ? null
          : { target: door.target, phase: "out", elapsed: 0 },
      ink: knock === undefined ? baseState.ink : knock.result.ink,
      dialogue:
        knock === undefined
          ? baseState.dialogue
          : dialogueState(knock.knot, knock.result),
      party,
      wild: moved.wild,
      rng: moved.rng,
      backLink,
    };
  const afterPuzzles =
    trigger === undefined && (area.puzzles !== undefined || nextState.puzzleArea !== undefined)
      ? stepPuzzles(
          world,
          area,
          (excludeId) => solidArea(world, nextState, area, excludeId),
          nextState,
          input,
        )
      : nextState;
  const resolvedState =
    trigger === undefined && knock === undefined && area.playground !== undefined
      ? (trySeesawAutoBoard(world, area, solid, afterPuzzles, input) ?? afterPuzzles)
      : afterPuzzles;
  return {
    state: knock === undefined
      ? resolvedState
      : applyItemTags(world, resolvedState, knock.result.line?.tags ?? []),
    events,
  };
}

export function step(
  world: World, state: State, input: ActionFrame, options?: StepOptions,
): { state: State; events: Event[] } {
  const weatherMode = options?.weatherMode ?? "clear";
  const result = stepTick(
    world, state, input, options?.gentleTiming === true, options?.textSpeed,
    weatherMode, options?.bossSignatureChecks === true,
  );
  const synced = syncParty(world, result.state);
  const joined = options?.textSpeed === "instant" && synced.dialogue !== null
    ? { ...synced, dialogue: { ...synced.dialogue, revealed: synced.dialogue.text.length } }
    : synced;
  const staged = options?.cutscenes === true && joined.cutscene === undefined
    ? (() => {
        const triggered = findTriggeredCutscene(world, state, joined);
        if (triggered === undefined) return joined;
        const base = triggered.trigger?.kind === "before-knot"
          ? { ...joined, dialogue: null, ink: state.ink }
          : joined;
        return startCutscene(world, base, triggered.id);
      })()
    : joined;
  const calmsDelta = totalCalmsCount(staged) - totalCalmsCount(state);
  const afterCalmGarden = calmsDelta > 0 && staged.garden !== undefined
    ? advanceGardenOnCalm(
        world.garden, staged, calmsDelta, gardenDewBonusForWeather(staged.tick, weatherMode),
      )
    : staged;
  const afterGarden = afterCalmGarden.garden !== undefined
    ? advanceGardenOnChapter(world, afterCalmGarden) : afterCalmGarden;
  const levelUps = levelUpEvents(world, state, afterGarden);
  let postLevelState = afterGarden;
  for (const event of levelUps) {
    if (event.type === "level-up")
      postLevelState = restoreMemberFullVitals(postLevelState, event.member);
  }
  return { state: postLevelState, events: [...result.events, ...levelUps] };
}

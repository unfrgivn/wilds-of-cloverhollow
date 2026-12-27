// Bridge between the shipped Cloverhollow rules and the 3D story renderer.
// All movement, collision, gates, Ink dialogue and progression stay in
// src/core. This module only loads a real checkpoint and formats a view.
import {loadBrowserContent} from './src/content/load.ts';
import {
  battleView, blankInput, createState, parseSave, stableHash, step, targetInteractable,
} from './src/core/index.ts';
import {resolveWayfinder} from './src/core/wayfinder.ts';
import {resolveSoothedPhase, resolveRewardPhase} from './src/core/battle-resolve.ts';
import {soothedBattle} from './src/view3d/arena-outcome.ts';
import {targetName} from './src/view3d/target-name.ts';
export {crittersIn, npcsIn} from './src/view3d/cast.ts';

export function awardArenaVictory(world, state) {
  const battle = state.battle, critter = world.critters[battle.critterId];
  const won = soothedBattle(world, battle);
  const reward = resolveSoothedPhase(world, state, won, critter);
  return resolveRewardPhase(world, state, state, reward, critter, 'clear');
}
import checkpointSave from './content/qa/saves/fountain-frog.json';
import treeHouseSave from './content/qa/saves/tree-house.json';
import eastHallSave from './content/qa/saves/school.json';
import classroomSave from './content/qa/saves/lasso.json';
import gymSave from './content/qa/saves/gym.json';
import musicSave from './content/qa/saves/music.json';
import arcadeSave from './content/qa/saves/arcade-open.json';
import arcadeChaosSave from './content/qa/saves/arcade.json';
import clubhouseSave from './content/qa/saves/clubhouse.json';
import fieldSave from './content/qa/saves/field.json';
import baySave from './content/qa/saves/bay-bluebird.json';
import passSave from './content/qa/saves/lantern.json';
import trailSave from './content/qa/saves/squirrel.json';
import woodsSave from './content/qa/saves/woods.json';
import hillsSave from './content/qa/saves/hills-lookout.json';

export const CHECKPOINT_ID = 'new-game';
// Validated, read-only QA saves for inspecting later scenes. They never write
// back to disk. `new-game` remains the only campaign start.
export const QA_CHECKPOINTS = {
  'fountain-frog': checkpointSave,
  'tree-house': treeHouseSave,
  'east-hall': eastHallSave,
  classroom: classroomSave,
  gym: gymSave,
  music: musicSave,
  arcade: arcadeSave,
  'arcade-chaos': arcadeChaosSave,
  clubhouse: clubhouseSave,
  field: fieldSave,
  bay: baySave,
  pass: passSave,
  trail: trailSave,
  woods: woodsSave,
  hills: hillsSave,
};
export async function loadStory(checkpointId = CHECKPOINT_ID) {
  const {world, fixtures} = await loadBrowserContent();
  const fresh = createState(world, fixtures['new-game']);
  let checkpoint = fresh;
  if (Object.hasOwn(QA_CHECKPOINTS, checkpointId)) {
    checkpoint = parseSave(JSON.stringify(QA_CHECKPOINTS[checkpointId]), fresh, {}, world.levels.thresholds);
    if (checkpoint === null) throw new Error(`The real ${checkpointId} checkpoint did not validate`);
  } else {
    checkpointId = CHECKPOINT_ID;
  }
  return {world, checkpoint, checkpointHash: stableHash(checkpoint), checkpointId};
}

export function cloneState(state) {
  return structuredClone(state);
}

export function stepStory(world, state, input) {
  // The 3D bridge keeps the real campaign battle rules and outcome, while
  // using the shipped gentle-timing accessibility option for its simple HUD.
  return step(world, state, input, {textSpeed: 'instant', gentleTiming: state.battle !== null});
}

export function snapshot(world, state, checkpointId = CHECKPOINT_ID) {
  const objective = resolveWayfinder(world, state);
  const target = targetInteractable(world, state);
  const dialogue = state.dialogue === null ? null : {
    speaker: state.dialogue.speaker ?? '',
    text: state.dialogue.text.slice(0, Math.floor(state.dialogue.revealed)),
    fullLength: state.dialogue.text.length,
    choices: [...state.dialogue.choices],
    selected: state.dialogue.selected,
    ended: state.dialogue.ended === true,
  };
  return {
    checkpoint: checkpointId, area: state.area, areaName: world.areas[state.area]?.name ?? state.area,
    x: state.player.x, y: state.player.y, facing: state.facing, tick: state.tick, hash: stableHash(state),
    objective: {
      label: objective.label, hint: objective.maddieHint, targetArea: objective.targetArea,
      nextPoint: objective.nextPoint, via: objective.via, reachable: objective.reachable,
      complete: objective.complete,
    },
    prompt: target === undefined ? null : {
      id: target.id ?? target.knot, name: targetName(world, state, target), verb: target.prompt,
      x: target.point.x, y: target.point.y,
    },
    dialogue,
    transition: state.transition === null ? null : {area: state.transition.target.area, phase: state.transition.phase, elapsed: state.transition.elapsed},
    battle: state.battle !== null,
    arcade: state.arcade === null ? null : {game: state.arcade.game, phase: state.arcade.phase}, coins: state.coins,
    battleView: state.battle === null ? null : battleView(world, state),
    critters: {...state.critters},
  };
}

export function moveFrame(move, confirm, choose, cancel) {
  const input = {...blankInput(), move, confirm: !!confirm, cancel: !!cancel};
  if (choose !== undefined && choose !== null) input.choose = choose;
  return input;
}

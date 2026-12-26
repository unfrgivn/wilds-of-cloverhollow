// Bridge between the shipped Cloverhollow rules and the 3D story renderer.
// All movement, collision, gates, Ink dialogue and progression stay in
// src/core. This module only loads a real checkpoint and formats a view.
import {loadBrowserContent} from './src/content/load.ts';
import {
  battleView, blankInput, createState, effectiveAreaNpcs, npcLivePoint, npcVisible, parseSave,
  presentCritters, stableHash, step, targetInteractable,
} from './src/core/index.ts';
import {resolveWayfinder} from './src/core/wayfinder.ts';
import {resolveSoothedPhase, resolveRewardPhase} from './src/core/battle-resolve.ts';

export function awardArenaVictory(world, state) {
  const battle = state.battle, critter = world.critters[battle.critterId];
  const won = {...battle, calm: critter.calmMax ?? 100, phase: 'soothed'};
  if (battle.foes) won.foes = battle.foes.map(f => ({...f, calm:f.calmMax, soothed:true}));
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
const NAMES = {
  fountain: 'Fountain', 'lullaby-plaza': 'Lullaby Stone', notice_board: 'Notice Board',
  'plaza-errand-board': 'Errand Board', bakery: 'Bakery', grocery: 'Grocery',
  'ice-cream': 'Ice Cream Cart', flora: 'Flora', sammy: 'Sammy', gus: 'Gus',
  'bus-stop': 'Bus Stop', 'fountain-frog': 'Fountain Frog',
};

export function targetName(target) {
  if (!target) return '';
  const raw = String(target.id ?? target.knot ?? '');
  const key = raw.replace(/^(npc|critter|glow):/, '');
  return NAMES[key] ?? key.split(/[-_]/).map(part => part[0]?.toUpperCase() + part.slice(1)).join(' ');
}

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

export function npcsIn(world, state, areaId = state.area) {
  const area = world.areas[areaId];
  if (area === undefined) return [];
  return effectiveAreaNpcs(world, state, area)
    .filter(npc => npcVisible(world, state, npc))
    .map(npc => {
      const live = npcLivePoint(state, npc);
      return {id: npc.id, px: live.x, py: live.y, facing: live.facing, moving: live.moving};
    });
}

export function crittersIn(world, state, areaId = state.area) {
  if (state.area !== areaId || world.areas[areaId] === undefined) return [];
  const animals = presentCritters(world, state).map(critter => ({
    id: critter.key, species: critter.kind.species, mood: critter.mood,
    px: critter.point.x, py: critter.point.y,
  }));
  // The waiting flag ends the password interaction, not residence in the plaza.
  const id = 'school-raccoon';
  if (areaId === 'plaza' && state.critters[id] === 'calm' && !animals.some(a => a.id === id)) {
    const spot = world.areas[areaId].critters.find(piece => piece.id === id);
    if (spot) animals.push({id, species:'raccoon', mood:'calm', px:spot.point.x, py:spot.point.y});
  }
  return animals;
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
      id: target.id ?? target.knot, name: targetName(target), verb: target.prompt,
      x: target.point.x, y: target.point.y,
    },
    dialogue,
    transition: state.transition === null ? null : {area: state.transition.target.area, phase: state.transition.phase, elapsed: state.transition.elapsed},
    battle: state.battle !== null,
    battleView: state.battle === null ? null : battleView(world, state),
    critters: {...state.critters},
  };
}

export function moveFrame(move, confirm, choose) {
  const input = {...blankInput(), move, confirm: !!confirm};
  if (choose !== undefined && choose !== null) input.choose = choose;
  return input;
}

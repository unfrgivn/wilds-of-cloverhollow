// Bridge between the shipped Cloverhollow rules and the 3D story renderer.
// All movement, collision, gates, Ink dialogue and progression stay in
// src/core. This module only loads a real checkpoint and formats a view.
import {loadBrowserContent} from './src/content/load.ts';
import {
  blankInput, createState, npcLivePoint, parseSave, stableHash, step, targetInteractable,
} from './src/core/index.ts';
import {resolveWayfinder} from './src/core/wayfinder.ts';
import checkpointSave from './content/qa/saves/fountain-frog.json';

export const CHECKPOINT_ID = 'new-game';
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
  if (checkpointId === 'fountain-frog') {
    checkpoint = parseSave(JSON.stringify(checkpointSave), fresh, {}, world.levels.thresholds);
    if (checkpoint === null) throw new Error('The real fountain-frog checkpoint did not validate');
  }
  return {world, checkpoint, checkpointHash: stableHash(checkpoint), checkpointId};
}

export function cloneState(state) {
  return structuredClone(state);
}

export function stepStory(world, state, input) {
  return step(world, state, input, {textSpeed: 'instant'});
}

export function npcsIn(world, state, areaId = state.area) {
  const area = world.areas[areaId];
  if (area === undefined) return [];
  return area.npcs.map(npc => {
    const live = npcLivePoint(state, npc);
    return {id: npc.id, px: live.x, py: live.y, facing: live.facing, moving: live.moving};
  });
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
    critters: {...state.critters},
  };
}

export function moveFrame(move, confirm) {
  return {...blankInput(), move, confirm: !!confirm};
}

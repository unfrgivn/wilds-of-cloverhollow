export type Ground = { x: number; z: number };

/** Heads are wider than the gap the 2D map leaves between two people talking, in metres. */
export const TALKING_GAP = 1.25;
const STEP = 0.1;

/** Actors on a stage "cheat out": a speaker looks halfway between Fae and the audience. */
export function cheatOut(speaker: Ground, fae: Ground, lens: Ground): Ground {
  const far = Math.hypot(fae.x - speaker.x, fae.z - speaker.z) || 1;
  const out = Math.hypot(lens.x - speaker.x, lens.z - speaker.z) || 1;
  const x = (fae.x - speaker.x) / far + (lens.x - speaker.x) / out;
  const z = (fae.z - speaker.z) / far + (lens.z - speaker.z) / out;
  const long = Math.hypot(x, z);
  // Between Fae and the lens there is no halfway: keep looking at her.
  return long < 0.5 ? fae : { x: speaker.x + (x / long) * far, z: speaker.z + (z / long) * far };
}

/**
 * Where Fae's doll stands so her head and the speaker's don't merge: straight back from
 * `other` until there is room, stopping early at furniture. Only the picture moves.
 */
export function stepBack(
  fae: Ground, other: Ground, blocked: (at: Ground) => boolean, room = TALKING_GAP,
): Ground {
  const dx = fae.x - other.x; const dz = fae.z - other.z; const gap = Math.hypot(dx, dz);
  if (gap >= room || gap < 0.05) return fae;
  const at = (far: number): Ground =>
    ({ x: other.x + (dx / gap) * far, z: other.z + (dz / gap) * far });
  let far = gap;
  while (far < room) {
    const next = Math.min(room, far + STEP);
    // Look a little past the heels, so she never stands in a chair.
    if (blocked(at(next + 0.2))) break;
    far = next;
  }
  return at(far);
}

/** Eases Fae away from whoever she is talking to, and home again when `near` is gone. */
export function createChatRoom(
  blocked: (at: Ground) => boolean,
): (at: Ground, near: Ground | undefined, dt: number) => Ground {
  const back = { x: 0, z: 0 };
  return (at, near, dt) => {
    const want = near === undefined ? at : stepBack(at, near, blocked);
    const ease = 1 - Math.exp(-dt * 7);
    back.x += (want.x - at.x - back.x) * ease; back.z += (want.z - at.z - back.z) * ease;
    return { x: at.x + back.x, z: at.z + back.z };
  };
}

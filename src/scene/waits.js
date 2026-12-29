import * as T from 'three';

// A part of an area that waits for the story variable `when`. `show(group, u)` sets it
// anywhere from 0 (not yet) to 1 (done) over `long` seconds.
export function waits(parent, when, x, y, z, ry, long, show) {
  const group = new T.Group(); let u = 0;
  group.position.set(x, y, z); group.rotation.y = ry; parent.add(group); show(group, 0);
  Object.assign(group.userData, {live: true, moves: true, waits: {when, turn(on, dt) {
    u = on ? Math.min(1, u + dt / long) : 0; show(group, u); return on && u < 1;
  }}});
  return group;
}

// A door leaf hung at (x, z), reaching to the right of there. It swings out towards the
// reader, a little too far, and settles.
export function hungDoor(parent, when, x, z) {
  return waits(parent, when, x, 0, z, 0, 1.3, (door, u) => {
    const eased = u * u * (3 - 2 * u); door.rotation.y = -2.45 * eased - .25 * Math.sin(u * Math.PI) * u;
  });
}

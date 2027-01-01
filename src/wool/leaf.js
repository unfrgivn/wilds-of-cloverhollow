import * as T from 'three';

// A door leaf on a hinge. It swings in as it would look from the front: it narrows
// toward the hinge and its free edge rises as it goes back. Drawn that way it stays in
// its own plane, so it never passes through the wall behind or anybody in front.
const REACH = 1.18, RISE = .11, NEAR = 4;

/** Hangs a leaf at `place`, reaching along +x. Add its meshes to what this returns. */
export function hangLeaf(parent, place) {
  const hinge = new T.Group(), swung = new T.Group(); hinge.applyMatrix4(place); swung.matrixAutoUpdate = false; hinge.add(swung); parent.add(hinge);
  hinge.userData = {moves: true, live: true, leaf: {open: 0, swing(open) {
    const turn = open * REACH; this.open = open;
    swung.matrix.set(Math.cos(turn), 0, 0, 0, RISE * Math.sin(turn), 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1); swung.matrixWorldNeedsUpdate = true;
  }}};
  return swung;
}

/** The leaf standing in each way out, by trigger id. `swing` takes 0 for shut to 1 for open. */
export function doorsOf(scene, area, onStage) {
  const ways = (area.triggers ?? []).map(({id, polygon}) => {
    const spots = polygon.map(([x, y]) => onStage(area, x, y));
    return {id, x: spots.reduce((sum, p) => sum + p.x / spots.length, 0), z: spots.reduce((sum, p) => sum + p.z / spots.length, 0)};
  });
  const doors = new Map(), at = new T.Vector3();
  scene.updateMatrixWorld(true);
  scene.traverse(o => {
    if (!o.userData.leaf) return;
    o.getWorldPosition(at);
    const far = way => Math.hypot(way.x - at.x, way.z - at.z), [way] = [...ways].sort((a, b) => far(a) - far(b));
    if (way !== undefined && far(way) < NEAR) doors.set(way.id, o.userData.leaf);
  });
  return doors;
}

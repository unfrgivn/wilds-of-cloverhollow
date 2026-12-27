import * as T from 'three';

// Where an action prompt points. The game's own interact points are spots for
// Fae to stand on, a step short of the thing itself, so whoever builds the thing
// tags it here. `parent` is whatever the thing was built in (a room, a rig's
// group), and `y` is where the tip of the prompt should rest: just above it, or
// on its upper edge for something tall.
export function mark(parent, id, x, y, z) {
  const spot = new T.Object3D(); spot.userData.mark = id; spot.position.set(x, y, z); parent.add(spot);
}

// Call before static parts are fused. Returns id -> {x, y, z} on the stage.
export function collectMarks(scene) {
  const found = new Map(); scene.updateMatrixWorld(true);
  scene.traverse(o => { if (o.userData.mark) { const {x, y, z} = o.getWorldPosition(new T.Vector3()); found.set(o.userData.mark, {x, y, z}); } });
  return found;
}

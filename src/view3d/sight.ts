import { Mesh, Raycaster, Vector3, type Object3D, type PerspectiveCamera } from "three";
import type { AreaScene } from "./area-scene";

const HEIGHTS = [0.35, 0.85, 1.35] as const;

/** Dev check: how much of Fae the scenery hides from the camera, from 0 to 1, and by what. */
export function sightOf(
  scene: AreaScene, camera: PerspectiveCamera,
): { hidden: number; by: string[] } {
  const { fae } = scene.actors.info(); const ray = new Raycaster(); const by = new Set<string>();
  const solids: Object3D[] = [];
  scene.stage.scene.traverseVisible((item) => {
    // One mesh draws a whole coat of loose fibres, so a ray cannot test it.
    if (item.name === "fibres") return;
    if (item instanceof Mesh && item.material.opacity > 0.5) solids.push(item);
  });
  let hidden = 0;
  for (const height of HEIGHTS) {
    const from = camera.position.clone(); const to = new Vector3(fae.x, height, fae.z).sub(from);
    // Stop short of her own body.
    ray.far = to.length() - 0.55; ray.ray.origin.copy(from); ray.ray.direction.copy(to.normalize());
    const hit = ray.intersectObjects(solids, false)[0]; if (hit === undefined) continue;
    hidden += 1 / HEIGHTS.length; let name = hit.object.name; let at = hit.object.parent;
    while (name === "" && at !== null) { name = at.name; at = at.parent; }
    by.add(name === "" ? "unnamed" : name);
  }
  return { hidden, by: [...by] };
}

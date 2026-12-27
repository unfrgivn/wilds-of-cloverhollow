import { Raycaster, Vector2, Vector3, type PerspectiveCamera } from "three";
import { PLAZA_SCALE } from "../../campaign-math.js";
import { areaPoint, stagePoint } from "../../stage.js";
import type { Area, Point } from "../core";

/** Converts between authored area pixels, the 3D stage and CSS pixels on screen. */
export type Projector = {
  /** CSS position of a spot `lift` authored pixels above the ground, or null behind the camera. */
  toScreen: (area: Area, point: Point, lift?: number) => Point | null;
  /** The ground under a CSS position, or null when it points at the sky. */
  toGround: (area: Area, client: Point) => Point | null;
};

export function createProjector(camera: PerspectiveCamera): Projector {
  const spot = new Vector3(); const ray = new Raycaster();
  return {
    toScreen: (area, point, lift = 0) => {
      const { x, z } = stagePoint(area, point.x, point.y);
      spot.set(x, lift / PLAZA_SCALE, z).project(camera);
      if (spot.z > 1) return null;
      return {
        x: (spot.x * 0.5 + 0.5) * window.innerWidth,
        y: (0.5 - spot.y * 0.5) * window.innerHeight,
      };
    },
    toGround: (area, client) => {
      ray.setFromCamera(new Vector2(
        (client.x / window.innerWidth) * 2 - 1, 1 - (client.y / window.innerHeight) * 2,
      ), camera);
      const { origin, direction } = ray.ray;
      if (direction.y > -0.02) return null;
      const reach = -origin.y / direction.y;
      return areaPoint(area, origin.x + direction.x * reach, origin.z + direction.z * reach);
    },
  };
}

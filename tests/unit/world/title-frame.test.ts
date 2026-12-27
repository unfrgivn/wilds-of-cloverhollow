import { describe, expect, it } from "vitest";
import { PerspectiveCamera, Vector3 } from "three";
import {
  EYE_HEIGHT, FAE_AT, LETTERS, MADDIE_AT, TITLE_FOV, frameTitle, groundHit,
  pickBox,
} from "../../../src/view3d/title-frame";

// The sizes the title is designed for, and the shape of an iPad mini.
const SCREENS = [[1280, 720], [874, 402], [667, 375], [1180, 820], [1133, 744]] as const;

function lens(aspect: number): PerspectiveCamera {
  const { distance, shift } = frameTitle(aspect);
  const camera = new PerspectiveCamera(TITLE_FOV, aspect, 0.12, 170);
  camera.setViewOffset(aspect, 1, 0, -shift, aspect, 1);
  camera.position.set(0, EYE_HEIGHT, distance);
  camera.lookAt(0, EYE_HEIGHT, 0);
  camera.updateMatrixWorld();
  return camera;
}
const onScreen = (camera: PerspectiveCamera, x: number, y: number, z: number) => {
  const point = new Vector3(x, y, z).project(camera);
  return { u: (point.x + 1) / 2, v: (1 - point.y) / 2 };
};

describe("title framing", () => {
  it.each(SCREENS)("keeps the whole name in the top half at %ix%i", (width, height) => {
    const camera = lens(width / height);
    const first = onScreen(camera, LETTERS.left, LETTERS.top, 0);
    const last = onScreen(camera, LETTERS.right, LETTERS.bottom, 0);
    expect(first.u).toBeGreaterThan(0.05);
    expect(last.u).toBeLessThan(0.95);
    expect(first.v).toBeGreaterThan(0.04);
    expect(last.v).toBeLessThan(0.5);
  });

  it.each(SCREENS)("stands Fae and Maddie at their places on the ground at %ix%i", (w, h) => {
    const camera = lens(w / h);
    const flat = (): number => 0;
    for (const at of [FAE_AT, MADDIE_AT]) {
      const along = new Vector3(at.u * 2 - 1, 1 - at.v * 2, 0.5).unproject(camera)
        .sub(camera.position).normalize();
      const feet = groundHit(camera.position, along, flat);
      const seen = onScreen(camera, feet.x, feet.y, feet.z);
      expect(seen.u).toBeCloseTo(at.u, 2);
      expect(seen.v).toBeCloseTo(at.v, 2);
      // In front of the name, and near enough to count her stitches.
      expect(feet.z).toBeGreaterThan(3);
      expect(feet.z).toBeLessThan(camera.position.z - 6);
    }
  });
});

describe("title surprises", () => {
  const clover = { id: "clover", box: { left: 100, top: 100, right: 114, bottom: 114 } };
  const letter = { id: "letter", box: { left: 90, top: 40, right: 190, bottom: 110 } };

  it("gives a small thing a fingertip to land on, first in line first", () => {
    expect(pickBox(122, 122, [clover, letter])?.id).toBe("clover");
    expect(pickBox(110, 105, [clover, letter])?.id).toBe("clover");
    expect(pickBox(170, 60, [clover, letter])?.id).toBe("letter");
  });

  it("finds nothing in the empty sky", () => {
    expect(pickBox(400, 20, [clover, letter])).toBeNull();
  });
});

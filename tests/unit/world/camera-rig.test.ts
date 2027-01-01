import { PerspectiveCamera, Scene } from "three";
import { describe, expect, it } from "vitest";
import { createCameraRig, type Stage } from "../../../src/scene/stage.js";

const stage: Stage = {
  scene: new Scene(), place: { setNpc: () => undefined, update: () => undefined },
  marks: new Map(), loose: [], turning: [], doors: new Map(), indoor: false, school: false,
  box: { left: -50, right: 50, back: -50, front: 50 },
};

function settled(ratio: number): { far: number; zoom: number } {
  const rig = createCameraRig(); const camera = new PerspectiveCamera(38, 2, 0.1, 100);
  const follow = (): number => rig.follow(camera, stage, { x: 0, z: 0, dt: 0.1 });
  follow(); rig.pinch(ratio);
  for (let i = 0; i < 100; i += 1) follow();
  return { far: follow(), zoom: rig.zoom };
}

describe("camera zoom", () => {
  it("rests at the usual distance and follows the ratio of a pinch", () => {
    expect(settled(1).far).toBeCloseTo(8.8);
    expect(settled(1.25).far).toBeCloseTo(8.8 / 1.25);
    expect(settled(0.8).far).toBeCloseTo(8.8 / 0.8);
  });

  it("stops at the high view and well short of Fae", () => {
    expect(settled(0.01).zoom).toBe(1); expect(settled(0.01).far).toBeCloseTo(17);
    expect(settled(100).far).toBeGreaterThan(5);
  });

  it("goes back to the usual view on reset", () => {
    const rig = createCameraRig(); rig.pinch(0.5); rig.yaw = 2; rig.reset();
    expect([rig.zoom, rig.yaw]).toEqual([0, 0]);
  });
});

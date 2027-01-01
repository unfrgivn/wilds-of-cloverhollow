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

describe("camera in conversation", () => {
  const room: Stage = {
    ...stage, indoor: true, box: { left: -12, right: 5.4, back: -8.2, front: 1.8 },
  };
  const talk = (fae: { x: number; z: number }, crowd: { x: number; z: number }) => {
    const rig = createCameraRig(); const camera = new PerspectiveCamera(40, 2.17, 0.1, 100);
    for (let i = 0; i < 100; i += 1)
      rig.follow(camera, room, { ...fae, crowd, talking: true, dt: 0.1 });
    return camera.position;
  };

  it("never swings out through a side wall, whoever stands beside it and on whichever side", () => {
    for (const wall of [-11, 2.4]) for (const dx of [-1.2, -0.6, 0.6, 1.2])
      for (const dz of [-1.2, -0.6, 0.6, 1.2]) {
        const at = talk({ x: wall, z: -3.5 }, { x: wall + dx, z: -3.5 + dz });
        expect(at.x).toBeGreaterThan(room.box.left + 1);
        expect(at.x).toBeLessThan(room.box.right - 1);
      }
  });

  it("still swings round to part two heads in the middle of the room", () => {
    const fae = { x: -3, z: -3.5 }; const at = talk(fae, { x: -3, z: -4.6 });
    expect(Math.abs(at.x - fae.x)).toBeGreaterThan(2);
  });
});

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

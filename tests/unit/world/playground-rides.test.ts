import { describe, expect, it } from "vitest";
import {
  chuteAt, CHUTE_LENGTH, createRiderPose, mapToRide, onPlank, SEESAW, SEESAW_BOARD_TICKS,
  SEESAW_PERIOD, seesawHeight, seesawPlank, seesawRiderPose, SLIDE, SLIDE_AT, SLIDE_AWAY,
  SLIDE_DURATION, slidePose, slideWalkTicks, SWING, SWING_HIP_RADIUS, SWING_MOUNT_TICKS,
  SWING_PERCH, SWING_PERIOD, swingAngle, swingPose, type RiderPose, type Spot3,
} from "../../../src/core";

const gap = (a: Spot3, b: Spot3): number => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
const POINTS = ["hip", "footA", "footB", "handA", "handB"] as const;

/** The farthest any part of her moves between one tick and the next. */
function worstStep(ticks: number, pose: (out: RiderPose, tick: number) => RiderPose): number {
  let before = pose(createRiderPose(), 0), worst = 0;
  for (let tick = 0.25; tick <= ticks; tick += 0.25) {
    const now = pose(createRiderPose(), tick);
    for (const key of POINTS) worst = Math.max(worst, gap(before[key], now[key]) * 4);
    expect(Math.abs(now.pitch - before.pitch)).toBeLessThan(0.08);
    before = now;
  }
  return worst;
}

describe("playground ride motion", () => {
  const from = { x: 0.2, z: 0.9 };

  it("swings a rope of one length, fastest at the bottom, with her on the seat", () => {
    const pivot = { x: 0, y: SWING.pivot, z: 0 };
    const seatRadius = Math.hypot(SWING_HIP_RADIUS, SWING_PERCH);
    const pose = createRiderPose();
    for (let tick = SWING_MOUNT_TICKS; tick < SWING_MOUNT_TICKS + SWING_PERIOD * 2; tick += 1) {
      swingPose(pose, from, tick, 1);
      expect(gap(pose.hip, pivot)).toBeCloseTo(seatRadius, 4);
      for (const hand of [pose.handA, pose.handB]) {
        expect(Math.abs(hand.x)).toBeCloseTo(SWING.ropeX, 6);
        // On the rope: in line with the pivot at the seat's own angle.
        expect(Math.atan2(hand.z, SWING.pivot - hand.y))
          .toBeCloseTo(swingAngle(tick, 1), 4);
      }
    }
    const speed = (t: number): number => Math.abs(swingAngle(t + 1, 1) - swingAngle(t, 1));
    const bottom = SWING_MOUNT_TICKS + SWING_PERIOD / 2;
    const end = SWING_MOUNT_TICKS + SWING_PERIOD / 4;
    expect(speed(bottom)).toBeGreaterThan(speed(end) * 8);
    // Laid back with legs out at the front; curled in with feet behind her at the back.
    const front = SWING_MOUNT_TICKS + SWING_PERIOD * 1.25, rear = front + SWING_PERIOD / 2;
    const ahead = (tick: number): number => {
      swingPose(pose, from, tick, 1);
      const angle = swingAngle(tick, 1);
      return (pose.footA.z - pose.hip.z) * Math.cos(angle) +
        (pose.footA.y - pose.hip.y) * Math.sin(angle);
    };
    expect(ahead(front)).toBeGreaterThan(0.4);
    expect(pose.pitch).toBeLessThan(-0.6);
    expect(ahead(rear)).toBeLessThan(-0.15);
    expect(pose.pitch).toBeGreaterThan(0.6);
    expect(Math.abs(swingAngle(end, 1, true))).toBeLessThan(Math.abs(swingAngle(end, 1)) / 2);
    // The seat builds from still once she is on it, as the rules ease it.
    const build = (t: number): number => Math.max(0, Math.min(1, (t - SWING_MOUNT_TICKS) / 60));
    expect(worstStep(SWING_MOUNT_TICKS + SWING_PERIOD * 2,
      (out, t) => swingPose(out, from, t, build(t)))).toBeLessThan(0.2);
  });

  it("climbs the rungs, follows the chute and lands without a jump", () => {
    const starts = [{ x: -1.2, z: 0.3 }, { x: 1.2, z: 0.6 }, { x: 0, z: -1.2 }];
    for (const start of starts) {
      const walk = slideWalkTicks(start);
      expect(worstStep(walk + SLIDE_DURATION,
        // A trot from the far side of the slide is the fastest anything moves.
        (out, t) => slidePose(out, start, t, walk))).toBeLessThan(0.3);
    }
    const walk = slideWalkTicks(from);
    const pose = createRiderPose();
    const rungs = SLIDE.rungs.map((r) => r.y + SLIDE.rungThick / 2);
    const stoodOn = new Set<number>();
    for (let tick = walk; tick < walk + SLIDE_AT.climb; tick += 1) {
      slidePose(pose, from, tick, walk);
      for (const foot of [pose.footA, pose.footB]) {
        rungs.forEach((y, i) => { if (Math.abs(foot.y - y) < 0.01) stoodOn.add(i); });
      }
    }
    expect([...stoodOn].sort()).toEqual([0, 1, 2, 3]);

    // Sliding: her seat stays the same height off the chute's curve, and she speeds up.
    const at = { x: 0, y: 0, dx: 1, dy: 0 };
    const off = (p: RiderPose): number => {
      let near = Infinity;
      for (let s = 0; s <= CHUTE_LENGTH; s += 0.005) {
        chuteAt(s, at);
        near = Math.min(near, Math.hypot(p.hip.x - at.x, p.hip.y - at.y));
      }
      return near;
    };
    const xs: number[] = [];
    for (let tick = walk + SLIDE_AT.push; tick < walk + SLIDE_AT.run; tick += 1) {
      slidePose(pose, from, tick, walk);
      expect(Math.abs(off(pose) - (SLIDE.bed + 0.1))).toBeLessThan(0.035);
      expect(pose.hip.z).toBe(SLIDE.z);
      xs.push(pose.hip.x);
    }
    const steps = xs.slice(1).map((x, i) => x - (xs[i] ?? 0));
    expect(steps.every((step) => step >= 0)).toBe(true);
    const fastest = Math.max(...steps);
    expect(fastest).toBeGreaterThan((steps[2] ?? 0) * 2);
    expect(fastest).toBeGreaterThan((steps.at(-1) ?? 0) * 2);

    slidePose(pose, from, walk + SLIDE_DURATION, walk);
    expect([pose.hip.x, pose.hip.z]).toEqual([SLIDE_AWAY.x, SLIDE_AWAY.z]);
    expect(pose.footA.y).toBeCloseTo(0, 6);
  });

  it("keeps both riders on the plank as it rocks, after getting on", () => {
    const seat = { x: 0, y: 0, z: 0 };
    for (const faeSign of [-1, 1]) {
      const pose = createRiderPose();
      for (const side of [faeSign, -faeSign]) {
        const turn = side === faeSign ? 0 : 1;
        // Fae is beside her own end; her friend trails a couple of metres behind.
        const start = turn === 0 ? { x: side * 1.6, z: 0.3 } : { x: side * 0.4, z: 1.6 };
        const ride = (out: RiderPose, t: number): RiderPose =>
          seesawRiderPose(out, side, faeSign, turn, start, t, 0.65);
        expect(worstStep(SEESAW_BOARD_TICKS + SEESAW_PERIOD * 2, ride)).toBeLessThan(0.22);
        for (let tick = SEESAW_BOARD_TICKS; tick < SEESAW_BOARD_TICKS + SEESAW_PERIOD; tick += 1) {
          ride(pose, tick);
          onPlank(seat, seesawPlank(tick, faeSign, 0.65), side * (SEESAW.seatX - 0.05),
            SEESAW.seatTop + 0.1, 0);
          // Only the tiny float at the top lifts her off the seat.
          expect(gap(pose.hip, seat)).toBeLessThan(0.075);
          expect(Math.min(pose.footA.y, pose.footB.y)).toBeGreaterThanOrEqual(0);
          expect(Math.abs(pose.footA.z)).toBeGreaterThan(SEESAW.width / 2);
        }
      }
    }
    // Both ends take turns reaching the ground, on a continuous plank.
    const heights = Array.from({ length: SEESAW_PERIOD * 4 },
      (_, i) => seesawHeight(SEESAW_BOARD_TICKS + i / 4, 1));
    expect(Math.min(...heights)).toBeCloseTo(-1, 1);
    expect(Math.max(...heights)).toBeCloseTo(1, 1);
    heights.slice(1).forEach((h, i) => expect(Math.abs(h - (heights[i] ?? 0))).toBeLessThan(0.03));
  });

  it("turns a map spot into ride metres", () => {
    expect(mapToRide({ x: 100, y: 100 }, { x: 176, y: 100 }).x).toBeCloseTo(2, 4);
  });
});

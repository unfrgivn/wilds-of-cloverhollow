import { Vector3, type Group, type Mesh, type MeshLambertMaterial, type Object3D } from "three";
import { brokenDeck, HOLLOWS, mistBank, risingStone } from "../wool/gaps.js";
import { lassoRope } from "../wool/rope.js";
import { PLAZA_SCALE } from "../scene/campaign-math.js";
import {
  isPressurePlateActive, isPuzzleSolved, isSteppingStoneGroupLit, mirrorOrientation,
  pushablePosition, tracePrismBeams, type Area, type LassoArcState, type Point, type Polygon,
  type PrismOrientation, type State, type World,
} from "../core";
import {
  evaluateSolveBurstParticles, goalAnchor, mirrorArms, SOLVE_SPARKLE_COUNT,
  type SolveBurstParticle,
} from "./puzzle-geom";
import { groupAt, paint, part } from "./parts";
import {
  buildBell, buildGate, buildGrapple, buildPlate, buildPushable,
} from "./puzzle-parts";
import { createMoment } from "./puzzle-moment";
import { createSongBed } from "./song-bed";
import type { Stage } from "../scene/stage.js";

type Ground = { x: number; z: number };
type OnStage = (x: number, y: number) => Ground;
export type PuzzleLayer = {
  update: (
    state: State, previous: State | undefined, alpha: number, hand: Vector3,
    reducedMotion: boolean,
  ) => void;
  sparkles: (state: State, reducedMotion: boolean) => SolveBurstParticle[];
  info: () => { beams: number; lasso: boolean; stonesLit: string[]; platesOn: string[] };
  /** What the rope is on, while the reader should be looking at it. */
  roped: () => { x: number; y: number } | null;
};
const BEAM_HEIGHT = 0.75; const CHIME_TICKS = 40;
/** How long the vines take to draw back. */
const PART_TICKS = 70;
/** The brass ring on a swing crook, and the height of everything else she ropes. */
const RING_HEIGHT = 1.27; const ROPE_HEIGHT = 0.8;
/** A pulled post leans toward the reader, and the loop round it goes too. */
const LEAN = 0.24;
/** The rules pull in a fifth of a second; the loop stays on about a second to be seen. */
const ON_TICKS = 66; const BACK_TICKS = 26;
/** Walking this far from where she threw draws it in at once. */
const LET_GO = 60;

/** Turns a mirror so that its face joins the two directions it bends light between. */
function mirrorYaw(orientation: PrismOrientation): number {
  const [a, b] = mirrorArms(orientation); return Math.atan2(a.x + b.x, a.y + b.y);
}

/** Every pushable, plate, mirror, bell, post, gate and stone, drawn from live puzzle state. */
export function createPuzzleLayer(
  world: World, parent: Object3D, area: Area, onStage: OnStage, marks: Stage["marks"],
): PuzzleLayer | null {
  const puzzles = area.puzzles; if (puzzles === undefined) return null;
  const root = groupAt(parent, 0, 0);
  const stand = (point: Point): Group => {
    const { x, z } = onStage(point.x, point.y); return groupAt(root, x, z);
  };
  const pit = (polygon: Polygon): { at: Group; wide: number; deep: number } => {
    const xs = polygon.map(([x]) => x); const ys = polygon.map(([, y]) => y);
    const low = onStage(Math.min(...xs), Math.min(...ys));
    const high = onStage(Math.max(...xs), Math.max(...ys));
    return { at: groupAt(root, (low.x + high.x) / 2, (low.z + high.z) / 2),
      wide: high.x - low.x, deep: high.z - low.z };
  };
  const pushables = (puzzles.pushables ?? []).map((def) =>
    ({ def, group: buildPushable(root, def) }));
  const plates = (puzzles.plates ?? []).map((def) => ({ def, plate: buildPlate(stand(def), def) }));
  const emitters = (puzzles.emitters ?? []).map((def) => {
    const at = stand(def); part(at, "taper", "#9c98a6", [0, 0.3, 0], [0.6, 0.6, 0.6]);
    return { def, gem: part(at, "gem", "#ffd98a", [0, BEAM_HEIGHT, 0], [0.42, 0.56, 0.42]) };
  });
  const mirrors = (puzzles.mirrors ?? []).map((def) => {
    const at = stand(def); part(at, "rod", "#8f8a94", [0, 0.12, 0], [0.8, 0.24, 0.8]);
    const pane = groupAt(at, 0, 0);
    part(pane, "box", "#e0b45c", [0, BEAM_HEIGHT, -0.06], [0.86, 0.94, 0.08]);
    part(pane, "box", "#d8f2fb", [0, BEAM_HEIGHT, 0], [0.7, 0.78, 0.08], { glow: 0.45 });
    return { def, pane };
  });
  const receivers = (puzzles.receivers ?? []).map((def) => {
    const at = stand(def); part(at, "taper", "#9c98a6", [0, 0.28, 0], [0.8, 0.56, 0.8]);
    return { def, gem: part(at, "ball", "#8be2d8", [0, BEAM_HEIGHT, 0], [0.5, 0.5, 0.5]) };
  });
  const bells = (puzzles.bells ?? []).map((def) => {
    const { x, z } = onStage(def.x, def.y);
    return { def, bell: buildBell(groupAt(root, x, z - 0.35), def) };
  });
  const grapples = (puzzles.grapples ?? []).map((def) =>
    ({ def, grapple: buildGrapple(stand(def), def) }));
  const gates = (puzzles.bridges ?? []).map((def) => {
    const { at, wide, deep } = pit(def.polygon);
    return { def, gate: buildGate(at, def, wide, deep), moment: createMoment(PART_TICKS) };
  });
  const bed = createSongBed(root, area, onStage, marks);
  const crossings = (puzzles.steppingStones ?? []).map((def) => {
    const { at, wide, deep } = pit(def.gapPolygon);
    const hollow = HOLLOWS[area.id] !== undefined;
    if (!hollow) brokenDeck(at, wide, deep);
    // Each stone fills its own stretch of the way over, since Fae may walk anywhere on it.
    const xs = def.stones.map(({ x }) => x);
    const apart = (Math.max(...xs) - Math.min(...xs)) / PLAZA_SCALE / Math.max(1, xs.length - 1);
    const stones = def.stones.map((stone, i) =>
      risingStone(stand(stone), Math.min(0.8, apart * 0.88), Math.min(1.3, deep * 0.45), 0xcbb8f5,
        { glow: true, seed: i }));
    const mist = mistBank(at, wide, area.id === "mist" ? deep * 1.9 : deep);
    return { def, stones, mist, moment: createMoment(PART_TICKS * 2) };
  });
  const beams: Mesh<MeshLambertMaterial>[] = [];
  const rope = lassoRope(root); const loop = new Vector3();
  let thrown: { arc: LassoArcState; landed: number } | null = null;
  let roped: { x: number; y: number } | null = null;
  let info = { beams: 0, lasso: false, stonesLit: [""], platesOn: [""] };

  const drawBeams = (state: State): number => {
    const light = tracePrismBeams(area, state);
    for (const { def, gem } of emitters) {
      gem.material = paint(def.requiresLantern === true ? "#b98eff" : "#ffd98a",
        light.activeEmitters.includes(def.id) ? 0.95 : 0.12);
    }
    for (const { def, gem } of receivers) {
      gem.material = paint("#8be2d8", light.energizedReceivers.includes(def.id) ? 0.95 : 0.1);
    }
    light.segments.forEach((segment, i) => {
      const from = onStage(segment.from.x, segment.from.y);
      const to = onStage(segment.to.x, segment.to.y);
      const beam = beams[i] ?? part(root, "box", "#ffd98a", [0, 0, 0], [1, 1, 1], { cast: false });
      beams[i] = beam; beam.material = paint(segment.requiresLantern === true
        ? "#b98eff" : "#ffd98a", 0.95);
      beam.position.set((from.x + to.x) / 2, BEAM_HEIGHT, (from.z + to.z) / 2);
      beam.rotation.y = Math.atan2(to.x - from.x, to.z - from.z);
      beam.scale.set(0.1, 0.1, Math.max(0.05, Math.hypot(to.x - from.x, to.z - from.z)));
    });
    beams.forEach((beam, i) => { beam.visible = i < light.segments.length; });
    return light.segments.length;
  };
  /** The rope on a post or lever after the pull, `age` ticks since it landed. */
  const leanOf = (lasso: LassoArcState): number =>
    grapples.some(({ def }) => def.id === lasso.targetId && def.kind === "post") ? LEAN : 0;
  const drawHeld = (lasso: LassoArcState, hand: Vector3, age: number): void => {
    const to = onStage(lasso.to.x, lasso.to.y);
    const home = Math.max(0, (age - ON_TICKS) / BACK_TICKS);
    loop.set(to.x, ROPE_HEIGHT + Math.sin(home * Math.PI) * 0.5, to.z + leanOf(lasso))
      .lerp(hand, home * home);
    rope.lay(hand, loop, 0.3 + 0.2 * Math.min(1, home * 3) * (1 - home), {
      turn: home * 6, sag: 0.45 * (1 - home), wave: age < 8 ? 0.05 : 0.012, t: age / 60,
    });
  };
  const drawRope = (state: State, hand: Vector3): void => {
    const lasso = state.puzzleArea?.lasso;
    roped = null;
    // Only what stays put keeps the loop: a swing and a yank move, and a miss catches nothing.
    if (lasso?.kind === "pull" || lasso?.kind === "rotate") {
      thrown = { arc: lasso, landed: state.tick + lasso.duration - lasso.tick };
    }
    if (lasso === undefined) {
      const age = thrown === null ? -1 : state.tick - thrown.landed;
      const gone = thrown !== null && Math.hypot(
        state.player.x - thrown.arc.from.x, state.player.y - thrown.arc.from.y) > LET_GO;
      if (thrown === null || age < -thrown.arc.duration || age >= ON_TICKS + BACK_TICKS || gone) {
        thrown = null; rope.hide(); return;
      }
      if (age < ON_TICKS) roped = thrown.arc.to;
      drawHeld(thrown.arc, hand, Math.max(0, age));
      return;
    }
    if (thrown !== null && thrown.arc === lasso) roped = lasso.to;
    const to = onStage(lasso.to.x, lasso.to.y);
    const u = Math.min(1, Math.max(0, lasso.tick / Math.max(1, lasso.duration)));
    // Out and open in the first third, then pulled tight. A miss falls slack and comes back.
    const out = Math.min(1, u * 3); const miss = lasso.kind === "miss";
    const home = miss ? Math.max(0, u * 2 - 1) : 0; const tight = miss ? 0 : Math.min(1,
      Math.max(0, u - 1 / 3) * 8);
    const height = miss ? 0.12 : lasso.kind === "swing" ? RING_HEIGHT : ROPE_HEIGHT;
    loop.set(to.x, height + Math.sin(out * Math.PI) * 0.7, to.z + leanOf(lasso) * tight)
      .lerp(hand, 1 - out + out * home);
    rope.lay(hand, loop, (0.55 - 0.25 * tight) * (0.35 + 0.65 * out * (1 - home)), {
      turn: u * 20 * (1 - out), sag: miss ? 0.2 + home : 0.45 - 0.05 * tight,
      wave: 0.05 * (1 - tight), t: lasso.tick / 60,
    });
  };

  return {
    info: () => info,
    roped: () => roped,
    sparkles: (state, reducedMotion) => {
      const solved = state.area === area.id ? state.puzzleArea?.lastSolved : undefined;
      return solved === undefined ? [] : evaluateSolveBurstParticles(
        goalAnchor(area, state, solved.id), state.tick - solved.tick, SOLVE_SPARKLE_COUNT,
        reducedMotion);
    },
    update: (state, previous, alpha, hand, reducedMotion) => {
      const live = state.puzzleArea; const platesOn: string[] = []; const stonesLit: string[] = [];
      for (const { def, group } of pushables) {
        const now = pushablePosition(area, state, def);
        const last = previous === undefined ? now : pushablePosition(area, previous, def);
        const { x, z } = onStage(last.x + (now.x - last.x) * alpha,
          last.y + (now.y - last.y) * alpha);
        // A sliding snowball rolls as far as it travels.
        if (def.kind === "snowball") {
          group.children[0]?.rotation.set(z * PLAZA_SCALE * 0.05, 0, -x * PLAZA_SCALE * 0.05);
        }
        group.position.set(x, 0, z);
      }
      for (const { def, plate } of plates) {
        const on = isPressurePlateActive(area, state, def); plate.set(on);
        if (on) platesOn.push(def.id);
      }
      for (const { def, pane } of mirrors) {
        pane.rotation.y = mirrorYaw(mirrorOrientation(area, state, def));
      }
      const chime = live?.recentChime; const age = chime === undefined
        ? CHIME_TICKS : state.tick - chime.tick;
      for (const { def, bell } of bells) {
        const rung = live?.fluteWheel?.bellId === def.id || Math.hypot(
          state.player.x - def.x, state.player.y - def.y) < (def.radius ?? 130);
        const answered = live?.solvedBells?.includes(def.id) === true ||
          (puzzles.goals ?? []).some((goal) =>
            goal.requireBells?.includes(def.id) === true && isPuzzleSolved(world, state, goal.id));
        bell.set(answered, rung && age < CHIME_TICKS
          ? Math.sin(age * 0.5) * 0.35 * (1 - age / CHIME_TICKS) : 0);
      }
      const opened = (id: string): boolean => (puzzles.goals ?? []).some((goal) =>
        goal.requireLevers?.includes(id) === true && isPuzzleSolved(world, state, goal.id));
      for (const { def, grapple } of grapples) {
        grapple.set(live?.pulledLevers?.includes(def.id) === true || opened(def.id));
      }
      for (const { def, gate, moment } of gates) {
        gate.set(moment(state, alpha, isPuzzleSolved(world, state, def.opensOn), reducedMotion));
      }
      bed?.update(world, state, alpha, reducedMotion);
      for (const { def, stones, mist, moment } of crossings) {
        const lit = isSteppingStoneGroupLit(world, state, def); if (lit) stonesLit.push(def.id);
        const u = moment(state, alpha, lit, reducedMotion);
        mist(Math.min(1, u * 1.6), reducedMotion ? 0 : (state.tick + alpha) / 60);
        stones.forEach((rise, i) => {
          rise(u * (1 + 0.4 * (stones.length - 1)) - i * 0.4);
        });
      }
      const count = drawBeams(state); drawRope(state, hand);
      info = { beams: count, lasso: live?.lasso !== undefined, stonesLit, platesOn };
    },
  };
}

import {
  Color, DoubleSide, InstancedMesh, Mesh, MeshLambertMaterial, Object3D, Shape, ShapeGeometry,
} from "three";
import {
  pointInArea, triggerWorld, type Bounds, type Doorway, type Ground,
} from "../scene/scene-kit.js";
import { signedDistance } from "../scene/land.js";
import type { Area } from "../core";
import { groupAt, paint, seeded, shapeOf } from "./parts";
import type { WildTheme } from "./wild-themes";
import { crystals } from "./wild-props";

type Spot = { x: number; y: number; z: number; sx: number; sy: number; sz: number; turn: number };

/** Lays one shape out many times in a single draw. */
function scatter(
  target: Object3D, shape: "stone" | "box" | "rod", color: string, spots: readonly Spot[],
): void {
  if (spots.length === 0) return;
  const mesh = new InstancedMesh(shapeOf(shape), paint(color), spots.length);
  const hand = new Object3D(); const shade = new Color();
  spots.forEach((spot, i) => {
    hand.position.set(spot.x, spot.y, spot.z); hand.scale.set(spot.sx, spot.sy, spot.sz);
    hand.rotation.set(0, spot.turn, 0); hand.updateMatrix(); mesh.setMatrixAt(i, hand.matrix);
    mesh.setColorAt(i, shade.set("#ffffff").offsetHSL(0, 0, -0.16 * ((i * 7) % 5) / 4));
  });
  mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false; target.add(mesh);
}

/** Walks a polygon's edge and reports evenly spaced spots with their outward direction. */
export function alongEdge(
  area: Area, points: readonly Ground[], step: number,
  visit: (at: Ground, out: Ground, turn: number) => void,
): void {
  points.forEach((a, i) => {
    const b = points[(i + 1) % points.length] ?? a;
    const length = Math.hypot(b.x - a.x, b.z - a.z); if (length < 0.05) return;
    let out = { x: (b.z - a.z) / length, z: -(b.x - a.x) / length };
    const mid = { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 };
    if (pointInArea(area, mid.x + out.x * 0.12, mid.z + out.z * 0.12)) {
      out = { x: -out.x, z: -out.z };
    }
    const count = Math.max(1, Math.round(length / step));
    for (let k = 0; k < count; k += 1) {
      const t = (k + 0.5) / count;
      visit({ x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t }, out,
        Math.atan2(b.x - a.x, b.z - a.z));
    }
  });
}
export const nearDoor = (doors: readonly Doorway[], at: Ground, reach = 0.5): boolean =>
  doors.some((door) => Math.abs(at.x - door.cx) < door.w / 2 + reach &&
    Math.abs(at.z - door.cz) < door.d / 2 + reach);

/** The cave's own rock, opened for a waterfall: none in its mouth, a cleft round its head. */
function cleft(rocks: readonly Spot[], mouth: Ground & { wide: number }): Spot[] {
  const clear = rocks.filter(({ x, z }) =>
    Math.abs(x - mouth.x) > mouth.wide / 2 || z < mouth.z - 0.9 || z > mouth.z + 1.5);
  const rock = (across: number, y: number, sx: number, sy: number, turn: number): Spot =>
    ({ x: mouth.x + across, y, z: mouth.z - 1.05, sx, sy, sz: 0.9, turn });
  const side = mouth.wide * 0.31 + 0.12;
  return [...clear,
    rock(-side, 1.1, 0.85, 2.4, 0.4), rock(side, 1.1, 0.9, 2.4, 2.1),
    rock(-side, 2.7, 0.8, 1.5, 1.7), rock(side, 2.65, 0.85, 1.6, 0.9),
    rock(-0.72, 3.5, 1.25, 0.95, 2.6), rock(0.08, 3.66, 1.2, 1.05, 0.2),
    rock(0.8, 3.48, 1.15, 0.9, 1.3)];
}

export function rimHollow(target: Object3D, area: Area, theme: WildTheme, bounds: Bounds,
  doors: readonly Doorway[], low: readonly Ground[][], mouth?: Ground & { wide: number }): void {
  const { rim } = theme; if (rim === undefined) return;
  const roll = seeded(area.id); const rocks: Spot[] = []; const roots: Spot[] = []; let step = 0;
  alongEdge(area, bounds.pts, 0.95, (at, out, turn) => {
    step += 1; if (nearDoor(doors, at)) return;
    // The camera looks north, so rock with floor beyond it hides whoever walks there.
    const hides = [1.6, 3, 4.5, 6].some((north) =>
      pointInArea(area, at.x + out.x * 1.2, at.z + out.z * 1.2 - north));
    if (hides && low.some((poly) => signedDistance(poly, at.x, at.z) > -2.6)) return;
    // Elsewhere it rises behind the party and stays knee high in front of the camera.
    const back = hides ? 0 : Math.max(0, -out.z);
    for (const [reach, grow] of [[0.55, 1], [1.8, 1.5]] as const) {
      const tall = (0.65 + back * (1.6 + roll() * 1.5)) * grow; const wide = 1.15 + roll() * 0.7;
      rocks.push({ x: at.x + out.x * reach, y: tall * 0.22, z: at.z + out.z * reach,
        sx: wide, sy: tall, sz: wide, turn: roll() * 6 });
    }
    if (rim.roots === true && back > 0.4 && step % 3 === 0) {
      roots.push({ x: at.x + out.x * 0.35, y: 1.2, z: at.z + out.z * 0.35,
        sx: 0.4, sy: 3.4, sz: 0.4, turn });
    }
    const gem = rim.crystals?.[step % rim.crystals.length];
    if (gem !== undefined && step % 5 === 0) {
      crystals(groupAt(target, at.x + out.x * 0.7, at.z + out.z * 0.7), gem,
        `${area.id}${step}`, 0.5 + back * 0.6);
    }
  });
  scatter(target, "stone", rim.color, mouth === undefined ? rocks : cleft(rocks, mouth));
  scatter(target, "rod", rim.accent, roots);
}

export function layDeck(target: Object3D, area: Area, theme: WildTheme, bounds: Bounds): void {
  const drop = theme.drop ?? 0.6; const [light, mid] = theme.palette;
  const shape = new Shape();
  bounds.pts.forEach((p, i) => {
    if (i === 0) shape.moveTo(p.x, -p.z); else shape.lineTo(p.x, -p.z);
  });
  const floor = new Mesh(new ShapeGeometry(shape.closePath()),
    new MeshLambertMaterial({ color: mid, side: DoubleSide }));
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; target.add(floor);
  // Planks are cut where the outline crosses them, so the deck keeps its authored shape.
  const planks: Spot[] = []; const wide = 0.46; const roll = seeded(area.id);
  for (let x = bounds.minX + wide / 2; x < bounds.maxX; x += wide) {
    const cuts: number[] = [];
    bounds.pts.forEach((a, i) => {
      const b = bounds.pts[(i + 1) % bounds.pts.length] ?? a;
      if ((a.x > x) !== (b.x > x)) cuts.push(a.z + ((x - a.x) * (b.z - a.z)) / (b.x - a.x));
    });
    cuts.sort((p, q) => p - q);
    for (let i = 0; i + 1 < cuts.length; i += 2) {
      const from = cuts[i] ?? 0; const to = cuts[i + 1] ?? 0; const cut = Math.max(1,
        Math.round((to - from) / 3));
      for (let k = 0; k < cut; k += 1) {
        const long = (to - from) / cut;
        planks.push({
          x, y: 0, z: from + long * (k + 0.5), sx: wide - 0.05, sy: 0.05 + roll() * 0.012,
          sz: long - 0.05, turn: 0,
        });
      }
    }
  }
  scatter(target, "box", light, planks);
  const posts: Spot[] = []; const rails: Spot[] = []; const piles: Spot[] = [];
  const doors = triggerWorld(area);
  alongEdge(area, bounds.pts, 1.7, (at, out, turn) => {
    piles.push({
      x: at.x, y: -drop / 2 - 0.1, z: at.z, sx: 0.26, sy: drop + 0.4, sz: 0.26, turn: 0,
    });
    rails.push({ x: at.x, y: -0.1, z: at.z, sx: 0.14, sy: 0.24, sz: 1.76, turn });
    if (nearDoor(doors, at)) return;
    posts.push({ x: at.x + out.x * 0.08, y: 0.32, z: at.z + out.z * 0.08,
      sx: 0.16, sy: 0.7, sz: 0.16, turn });
    rails.push({ x: at.x + out.x * 0.08, y: 0.56, z: at.z + out.z * 0.08,
      sx: 0.08, sy: 0.09, sz: 1.76, turn });
  });
  scatter(target, "rod", "#8a6344", piles); scatter(target, "rod", "#a87c57", posts);
  scatter(target, "box", "#b98d66", rails);
}

export function seaAround(bounds: Bounds, side: WildTheme["sea"]): Ground[] | null {
  if (side === undefined) return null;
  const far = 95;
  if (side === "north") {
    const shore = bounds.minZ - 1.1; const { minX, w } = bounds;
    const wave = Array.from({ length: 13 }, (_, i) => ({
      x: minX - 30 + ((w + 60) * i) / 12, z: shore - 0.5 + Math.sin(i * 1.7) * 0.5,
    }));
    return [{ x: minX - far, z: bounds.minZ - far }, { x: bounds.maxX + far, z: bounds.minZ - far },
      { x: bounds.maxX + far, z: shore }, ...wave.reverse(), { x: minX - far, z: shore }];
  }
  const { minX, maxX, minZ, maxZ } = bounds;
  return [{ x: minX - far, z: minZ - far }, { x: maxX + far, z: minZ - far },
    { x: maxX + far, z: maxZ + far }, { x: minX - far, z: maxZ + far }];
}

/** An island keeps its own beach: the sea has a hole where the walkable land is. */
export function seaRing(bounds: Bounds): Ground[] {
  const outer = seaAround(bounds, "around") ?? []; const beach = bounds.pts.map((p) => {
    const dx = p.x - bounds.cx; const dz = p.z - bounds.cz; const long = Math.hypot(dx, dz) || 1;
    return { x: p.x + (dx / long) * 2.4, z: p.z + (dz / long) * 2.4 };
  });
  const [corner] = outer; const [first] = beach;
  return corner === undefined || first === undefined ? outer
    : [...outer, corner, first, ...beach.slice(1), first];
}

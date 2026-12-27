import { Color, Fog, type Group, type Object3D } from "three";
import { PLAZA_SCALE } from "../../campaign-math.js";
import { paintedPalm, paintedTree } from "../../foliage.js";
import { paintedLand } from "../../land.js";
import {
  areaBounds, flowerPatch, placeNpcs, pointInArea, sign, triggerWorld,
  type Bounds, type Doorway, type Ground,
} from "../../scene-kit.js";
import { stagePoint, type StageBuilder } from "../../stage.js";
import type { Area, Polygon, World } from "../core";
import { landmarkFor } from "./landmarks";
import { groupAt, part, seeded } from "./parts";
import { alongEdge, layDeck, nearDoor, rimHollow, seaAround, seaRing } from "./wild-ground";
import { wildThemeFor, type WildTheme } from "./wild-themes";

const UNDER_DECK = -0.02;

function plant(target: Object3D, area: Area, theme: WildTheme, bounds: Bounds,
  doors: readonly Doorway[]): void {
  const roll = seeded(`${area.id}-trees`); let step = 0;
  alongEdge(area, bounds.pts, 2.3, (at, out) => {
    step += 1; if (nearDoor(doors, at, 1.6)) return;
    const reach = 1.5 + roll() * 2.2; const x = at.x + out.x * reach;
    const z = at.z + out.z * reach;
    // Tall trees keep off the south side, where they would stand before the camera.
    if (pointInArea(area, x, z) || pointInArea(area, x, z - 2.5)) return;
    if (theme.flowers === true && step % 2 === 0) flowerPatch(target, x, z, 0.8, 9, step);
    if (theme.palms === true && step % 3 === 0) paintedPalm(target, x, z, 0.8 + roll() * 0.3, step);
    const kind = theme.trees?.[step % theme.trees.length];
    if (kind !== undefined) paintedTree(target, x, z, 0.75 + roll() * 0.45, kind);
  });
}

function doorways(target: Object3D, world: World, theme: WildTheme, bounds: Bounds,
  doors: readonly Doorway[]): void {
  for (const door of doors) {
    const name = world.areas[door.target.area]?.name ?? door.id;
    const back = door.cz <= bounds.cz; const z = back ? door.cz - door.d / 2 - 0.2 : door.cz;
    if (theme.ground === "hollow" && back) {
      const at = groupAt(target, door.cx, z); const half = Math.max(1.1, door.w / 2 + 0.2);
      const color = theme.rim?.accent ?? "#6a6688";
      for (const side of [-1, 1]) {
        part(at, "stone", color, [side * half, 1.1, 0], [0.9, 2.5, 0.8], { ry: side });
      }
      part(at, "box", color, [0, 2.45, 0], [half * 2 + 0.9, 0.55, 0.7]);
      part(at, "box", "#fff1c4", [0, 1.05, -0.2], [half * 2 - 0.5, 2.1, 0.06],
        { glow: 0.75, cast: false });
      sign(at, name, 0, 2.5, 0.42, 0, { w: 2.1, h: 0.5, post: false });
    } else {
      const side = door.cx < bounds.cx ? 1 : -1;
      sign(target, name, door.cx + (door.w < door.d ? 0 : side * (door.w / 2 + 0.9)),
        1.25, door.w < door.d ? door.cz - door.d / 2 - 0.5 : z, 0, { w: 1.9, h: 0.56 });
    }
    part(target, "box", "#ffe9a8", [door.cx, 0.035, door.cz], [door.w * 0.8, 0.03, door.d * 0.8],
      { glow: 0.3, cast: false });
  }
}

const boxOf = (polygon: Polygon): { x: number; y: number; w: number; h: number } => {
  const xs = polygon.map(([x]) => x); const ys = polygon.map(([, y]) => y);
  const x = Math.min(...xs); const y = Math.min(...ys);
  return { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y };
};

/** Solid spots with nothing else on them still need something Fae can see and walk around. */
function fillBlockers(target: Object3D, area: Area, theme: WildTheme, at: (x: number, y: number) =>
  Ground): void {
  for (const polygon of area.blockers) {
    const { x, y, w, h } = boxOf(polygon); const middle = { x: x + w / 2, y: y + h / 2 };
    const taken = [...area.interactables, ...area.npcs].some(({ point }) =>
      point.x > x - 60 && point.x < x + w + 60 && point.y > y - 60 && point.y < y + h + 60);
    const spot = at(middle.x, middle.y);
    if (taken) continue;
    if (!pointInArea(area, spot.x, spot.z)) continue;
    const wide = w / PLAZA_SCALE; const deep = h / PLAZA_SCALE; const group = groupAt(target,
      spot.x, spot.z);
    part(group, "stone", theme.rim?.color ?? "#b3aeb0", [0, 0.4, 0], [wide * 1.1, 1.2,
      deep * 1.1]);
    part(group, "stone", theme.rim?.accent ?? "#c4beb8", [wide * 0.22, 0.65, deep * 0.1],
      [wide * 0.6, 1.1, deep * 0.7], { ry: 1 });
  }
}

function landmarks(target: Object3D, area: Area, at: (x: number, y: number) => Ground): void {
  for (const { id, point } of area.interactables) {
    const landmark = landmarkFor(id); if (landmark === null) continue;
    const spot = at(point.x, point.y); let z = spot.z - 0.7;
    if (landmark.big === true) {
      let back = spot.z; const limit = spot.z - 5;
      while (back > limit && pointInArea(area, spot.x, back)) back -= 0.25;
      z = back > limit ? back - 0.9 : spot.z - 1.2;
    }
    landmark.build(groupAt(target, spot.x, z), id);
  }
}

/** Gives the fairies of the Enchanted Forest their wings. */
function addWings(body: Group): void {
  for (const side of [-1, 1]) {
    part(body, "ball", "#dff3ff", [side * 0.34, 1.12, -0.2], [0.62, 0.9, 0.06],
      { rz: side * -0.5, glow: 0.5, cast: false });
    part(body, "ball", "#f6dcf4", [side * 0.28, 0.74, -0.2], [0.44, 0.56, 0.06],
      { rz: side * 0.4, glow: 0.5, cast: false });
  }
}

/** Builds any campaign area straight from its authored floor, doors, props and people. */
export function wildBuilder(world: World): StageBuilder {
  return (target, _kit, area) => {
    const theme = wildThemeFor(area.id); const bounds = areaBounds(area);
    const doors = triggerWorld(area);
    const at = (x: number, y: number): Ground => stagePoint(area, x, y);
    const deck = theme.ground === "deck"; const ground = groupAt(target, 0, 0);
    if (deck) ground.position.y = -(theme.drop ?? 0.6);
    paintedLand(ground, bounds.pts, bounds, {
      palette: deck && theme.sea === undefined
        ? ["#c4d796", "#b3ca86", "#d6dca4", "#8fb06f"] : theme.palette,
      sea: theme.sea === "around" && !deck ? seaRing(bounds) : seaAround(bounds, theme.sea),
      hills: theme.ground !== "hollow", woods: theme.woods ?? null,
      tufts: theme.tufts === true && !deck,
    });
    if (deck) layDeck(target, area, theme, bounds); else ground.position.y = UNDER_DECK;
    rimHollow(target, area, theme, bounds, doors);
    plant(ground, area, theme, bounds, doors);
    doorways(target, world, theme, bounds, doors);
    fillBlockers(target, area, theme, at); landmarks(target, area, at);
    const people = placeNpcs(target, area, Object.fromEntries(area.npcs
      .filter(({ id }) => id.startsWith("fairy-")).map(({ id }) => [id, { kid: true,
        scale: 0.62 }])));
    for (const [id, { body }] of people.groups) if (id.startsWith("fairy-")) addWings(body);
    return {
      setNpc: people.setNpc, hideNpcs: people.hideNpcs,
      update: (seconds) => {
        people.update(seconds);
        for (const [id, { body }] of people.groups) {
          if (id.startsWith("fairy-")) body.position.y = 0.35 + Math.sin(seconds * 2.2) * 0.12;
        }
      },
    };
  };
}

/** Hollows keep their own dim light and close air instead of the open sky. */
export function moodFor(
  area: Area,
): { theme: WildTheme; fog: Fog | null; background: Color | null } {
  const theme = wildThemeFor(area.id);
  if (theme.fog === undefined) return { theme, fog: null, background: null };
  const low = theme.skyLow ?? "#d9eeea";
  return { theme, fog: new Fog(low, theme.fog[0], theme.fog[1]), background: new Color(low) };
}

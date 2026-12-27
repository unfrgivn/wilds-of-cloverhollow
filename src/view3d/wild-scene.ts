import { Box3, type Object3D } from "three";
import { mark } from "../../marks.js";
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

/** Things to look at that are one of the area's own props: its id, and a height. */
const OWN_PROPS: Readonly<Record<string, readonly [string, number, number?]>> = {
  "island-lighthouse": ["lighthouse", 1.6, 1.2], "summit-thermos": ["bench-thermos", 1.2],
  "mist-band": ["mist-stones", 0.4], "gully-posts": ["bridge-posts", 1.4],
  seal: ["seal-open", 2.7],
};

function landmarks(target: Object3D, area: Area, at: (x: number, y: number) => Ground): void {
  for (const { id, point } of area.interactables) {
    const own = OWN_PROPS[id]; const prop = area.props.find((item) => item.id === own?.[0]);
    if (own !== undefined && prop !== undefined) {
      const { x, z: middle } = at(prop.x, prop.y);
      mark(target, id, x, own[1], middle + (own[2] ?? 0)); continue;
    }
    const landmark = landmarkFor(id); if (landmark === null) continue;
    const spot = at(point.x, point.y); let z = spot.z - 0.7;
    if (landmark.big === true) {
      let back = spot.z; const limit = spot.z - 5;
      while (back > limit && pointInArea(area, spot.x, back)) back -= 0.25;
      z = back > limit ? back - 0.9 : spot.z - 1.2;
    }
    const model = groupAt(target, spot.x, z); landmark.build(model, id);
    const top = new Box3().setFromObject(model).max.y + 0.12;
    mark(model, id, 0, Math.min(2.7, top), 0);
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
    return {
      setNpc: people.setNpc, hideNpcs: people.hideNpcs,
      update: (seconds, player) => {
        people.update(seconds, player);
        for (const [id, { body }] of people.groups) {
          if (id.startsWith("fairy-")) body.position.y = 0.35 + Math.sin(seconds * 2.2) * 0.12;
        }
      },
    };
  };
}

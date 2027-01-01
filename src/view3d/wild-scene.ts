import { Box3, type Object3D } from "three";
import { mark } from "../scene/marks.js";
import { PLAZA_SCALE } from "../scene/campaign-math.js";
import { paintedPalm, paintedTree } from "../scene/foliage.js";
import { paintedLand, signedDistance } from "../scene/land.js";
import {
  areaBounds, flowerPatch, placeNpcs, pointInArea, sign, triggerWorld,
  type Bounds, type Doorway, type Ground,
} from "../scene/scene-kit.js";
import { stagePoint, type StageBuilder } from "../scene/stage.js";
import { FALLS, HOLLOWS, STREAMS } from "../wool/gaps.js";
import type { Area, Polygon, World } from "../core";
import { landmarkFor } from "./landmarks";
import { groupAt, part, seeded } from "./parts";
import { alongEdge, layDeck, nearDoor, rimHollow, seaAround, seaRing } from "./wild-ground";
import { wildThemeFor, type WildTheme } from "./wild-themes";

const UNDER_DECK = -0.02;

function plant(target: Object3D, area: Area, theme: WildTheme, bounds: Bounds,
  doors: readonly Doorway[], low: readonly Ground[][]): void {
  // Nothing crowds the Ancient Tree, or its crown is never seen.
  const elder = area.interactables.find(({ id }) => id === "ancient-tree")?.point;
  const old = elder === undefined ? null : stagePoint(area, elder.x, elder.y);
  const roll = seeded(`${area.id}-trees`); let step = 0;
  alongEdge(area, bounds.pts, 2.3, (at, out) => {
    step += 1;
    // Nothing tall between the camera and a way out either.
    const veils = doors.some((door) => Math.abs(at.x - door.cx) < door.w / 2 + 8 &&
      at.z > door.cz - 1 && at.z < door.cz + door.d / 2 + 13);
    const crowds = old !== null && Math.abs(at.x - old.x) < 7 && at.z < old.z + 3;
    if (veils || crowds || nearDoor(doors, at, 1.6)) return;
    const reach = 1.5 + roll() * 2.2; const x = at.x + out.x * reach;
    const z = at.z + out.z * reach;
    if (pointInArea(area, x, z) || low.some((poly) => signedDistance(poly, x, z) > -1)) return;
    // The camera rides south of Fae, so a tree with floor anywhere that far to the north of it
    // would hang in the lens.
    const beforeCamera = [2.5, 4, 5.5, 7, 8.5].some((north) => pointInArea(area, x, z - north));
    if (theme.flowers === true && step % 2 === 0) flowerPatch(target, x, z, 0.8, 9, step);
    if (theme.palms === true && step % 3 === 0 && !beforeCamera)
      paintedPalm(target, x, z, 0.8 + roll() * 0.3, step);
    const kind = theme.trees?.[step % theme.trees.length];
    if (kind !== undefined && !beforeCamera) paintedTree(target, x, z, 0.75 + roll() * 0.45, kind);
  });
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
    const outline = (points: readonly (readonly [number, number])[]): Ground[] =>
      points.map(([x, y]) => at(x, y));
    const stream = STREAMS[area.id]; const river = stream === undefined ? null : outline(stream);
    const hollows = (HOLLOWS[area.id] ?? []).map((hollow) =>
      ({ ...hollow, poly: outline(hollow.poly) }));
    const low = [...(river === null ? [] : [river]), ...hollows.map(({ poly }) => poly)];
    paintedLand(ground, bounds.pts, bounds, {
      palette: deck && theme.sea === undefined
        ? ["#c4d796", "#b3ca86", "#d6dca4", "#8fb06f"] : theme.palette,
      hollows, banks: river !== null, sea: river ??
        (theme.sea === "around" && !deck ? seaRing(bounds) : seaAround(bounds, theme.sea)),
      hills: theme.ground !== "hollow", woods: theme.woods ?? null,
      tufts: theme.tufts === true && !deck,
    });
    if (deck) target.userData.deck = true;
    if (deck) layDeck(target, area, theme, bounds); else ground.position.y = UNDER_DECK;
    const falls = FALLS[area.id];
    rimHollow(target, area, theme, bounds, doors, low,
      falls === undefined ? undefined : { ...at(...falls.at), wide: falls.wide });
    plant(ground, area, theme, bounds, doors, low);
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

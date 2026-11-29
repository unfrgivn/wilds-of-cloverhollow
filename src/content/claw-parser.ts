import {
  array,
  box,
  calibrationHeader,
  edge,
  field,
  insideBox,
  integerIn,
  isFiniteNumber,
  pointTuple,
  record,
  strings,
  type Box,
} from "./parsers";
import type {
  ArcadeContent,
  ClawCalibration,
  ClawContent,
  CrowdPlush,
  HeapPlush,
} from "../core";

function parseTilt(
  source: Record<string, unknown>,
  file: string,
  label: string,
): number | undefined {
  if (source.tilt === undefined) return undefined;
  field(isFiniteNumber(source.tilt) && source.tilt >= -25 && source.tilt <= 25,
    file, `${label}.tilt`);
  return source.tilt;
}

function parseFlip(
  source: Record<string, unknown>,
  file: string,
  label: string,
): boolean | undefined {
  if (source.flip === undefined) return undefined;
  field(typeof source.flip === "boolean", file, `${label}.flip`);
  return source.flip;
}

// The claw machine (content/arcade.json, spec 8.2): the box, the claw's
// travel, its numbers, the heap, the crowd bed, and the lines.
export function parseClaw(
  value: unknown,
  file: string,
  prizes: ArcadeContent["prizes"],
): ClawContent {
  field(record(value), file, "claw");
  const intField = (
    source: Record<string, unknown>,
    name: string,
    minimum: number,
    label = `claw.${name}`,
  ): number => integerIn(source, name, minimum, file, label);
  field(record(value.box), file, "claw.box");
  const clawBox = {
    width: intField(value.box, "width", 1, "claw.box.width"),
    depth: intField(value.box, "depth", 1, "claw.box.depth"),
  };
  const railLeft = intField(value, "railLeft", 0);
  const railRight = intField(value, "railRight", 0);
  field(railLeft < railRight && railRight <= clawBox.width, file, "claw rail");
  const depthFront = intField(value, "depthFront", 0);
  const depthBack = intField(value, "depthBack", 0);
  field(depthFront < depthBack && depthBack <= clawBox.depth, file, "claw depth");
  const reach = intField(value, "reach", 1);
  field(array(value.heap) && value.heap.length > 0, file, "claw.heap");
  const heap: HeapPlush[] = value.heap.map((item, index) => {
    const label = `claw.heap[${index}]`;
    field(record(item) && typeof item.prize === "string" && strings(item.on), file, label);
    field(prizes.some((prize) => prize.id === item.prize), file, `${label}.prize`);
    const x = intField(item, "x", railLeft, `${label}.x`);
    const z = intField(item, "z", depthFront, `${label}.z`);
    field(x <= railRight && z <= depthBack, file, `${label} position`);
    const level = intField(item, "level", 0, `${label}.level`);
    const tilt = parseTilt(item, file, label);
    const flip = parseFlip(item, file, label);
    return {
      prize: item.prize, x, z, level, on: item.on,
      ...(tilt !== undefined ? { tilt } : {}),
      ...(flip !== undefined ? { flip } : {}),
    };
  });
  heap.forEach((plush, index) => {
    const label = `claw.heap[${index}]`;
    field(heap.findIndex((other) => other.prize === plush.prize) === index, file,
      `${label}: duplicate prize`);
    field(plush.level === 0 ? plush.on.length === 0 : plush.on.length > 0, file,
      `${label}.on: a plush on the floor rests on nothing, one above on something`);
    for (const id of plush.on) {
      const under = heap.find((other) => other.prize === id);
      const near = under !== undefined &&
        (plush.x - under.x) * (plush.x - under.x) + (plush.z - under.z) * (plush.z - under.z) <=
          9 * reach * reach;
      field(under !== undefined && under.level === plush.level - 1 && near, file,
        `${label}.on: ${id} is not one level down within three reaches`);
    }
    // The claw rests over the chute; nothing in the heap may be in reach there.
    field((railLeft - plush.x) * (railLeft - plush.x) +
      (depthFront - plush.z) * (depthFront - plush.z) > reach * reach, file,
      `${label}: in reach of the chute`);
  });
  const crowd: CrowdPlush[] = [];
  if (value.crowd !== undefined) {
    field(array(value.crowd), file, "claw.crowd");
    const seenIds = new Set<string>(heap.map((plush) => plush.prize));
    value.crowd.forEach((item, index) => {
      const label = `claw.crowd[${index}]`;
      field(
        record(item) &&
          typeof item.id === "string" &&
          item.id.trim().length > 0 &&
          typeof item.prize === "string",
        file,
        label,
      );
      field(!seenIds.has(item.id), file, `${label}: duplicate id`);
      seenIds.add(item.id);
      field(prizes.some((prize) => prize.id === item.prize), file, `${label}.prize`);
      const x = intField(item, "x", 0, `${label}.x`);
      const z = intField(item, "z", 0, `${label}.z`);
      field(x <= clawBox.width && z <= clawBox.depth, file, `${label} position`);
      const level = intField(item, "level", 0, `${label}.level`);
      const tilt = parseTilt(item, file, label);
      const flip = parseFlip(item, file, label);
      field(
        (railLeft - x) * (railLeft - x) + (depthFront - z) * (depthFront - z) > reach * reach,
        file,
        `${label}: in reach of the chute`,
      );
      crowd.push({
        id: item.id, prize: item.prize, x, z, level,
        ...(tilt !== undefined ? { tilt } : {}),
        ...(flip !== undefined ? { flip } : {}),
      });
    });
  }
  const lines = value.lines;
  field(record(lines) && typeof lines.slide === "string" && typeof lines.push === "string" &&
    typeof lines.won === "string" && lines.won.includes("{prize}") &&
    typeof lines.missed === "string" && typeof lines.stuck === "string" &&
    typeof lines.prizeTitle === "string", file, "claw.lines");
  return {
    tries: intField(value, "tries", 1),
    box: clawBox, railLeft, railRight, depthFront, depthBack, reach,
    speed: intField(value, "speed", 1),
    dropTicks: intField(value, "dropTicks", 1),
    grabTicks: intField(value, "grabTicks", 1),
    liftTicks: intField(value, "liftTicks", 1),
    releaseTicks: intField(value, "releaseTicks", 1),
    heap,
    crowd,
    lines: {
      slide: lines.slide, push: lines.push, won: lines.won, missed: lines.missed,
      stuck: lines.stuck, prizeTitle: lines.prizeTitle,
    },
  };
}

// The claw machine painting's calibration (spec 8.2): every number finite,
// the window and the plate inside the image, the floor's back edge above and
// narrower than its front, the ceiling meeting the glass above the back wall,
// and the chute's mouth four points on the floor.
export function parseClawCalibration(value: unknown, file: string): ClawCalibration {
  const { raw, image, size, bounds } = calibrationHeader(value, file);
  const level = (item: unknown): item is { y: number } => record(item) && isFiniteNumber(item.y);
  const rounded = (item: unknown): item is Box & { radius: number } =>
    record(item) && isFiniteNumber(item.radius) && item.radius >= 0 && box(item);
  field(rounded(raw.glass) && insideBox(raw.glass, bounds), file, "glass");
  field(box(raw.plate) && insideBox(raw.plate, bounds), file, "plate");
  field(record(raw.floor) && edge(raw.floor.front) && edge(raw.floor.back) &&
    raw.floor.back.y < raw.floor.front.y &&
    raw.floor.back.right - raw.floor.back.left <
      raw.floor.front.right - raw.floor.front.left, file, "floor");
  field(record(raw.ceiling) && level(raw.ceiling.front) && level(raw.ceiling.back) &&
    raw.ceiling.front.y < raw.ceiling.back.y &&
    raw.ceiling.back.y < raw.floor.back.y, file, "ceiling");
  field(record(raw.chute) && array(raw.chute.mouth) && raw.chute.mouth.length === 4 &&
    raw.chute.mouth.every(pointTuple), file, "chute.mouth");
  const { glass, plate } = raw;
  return {
    image,
    size,
    glass: { x: glass.x, y: glass.y, w: glass.w, h: glass.h, radius: glass.radius },
    floor: { front: { ...raw.floor.front }, back: { ...raw.floor.back } },
    ceiling: { front: { y: raw.ceiling.front.y }, back: { y: raw.ceiling.back.y } },
    chute: { mouth: raw.chute.mouth.map(([x, y]) => [x, y]) },
    plate: { x: plate.x, y: plate.y, w: plate.w, h: plate.h },
  };
}

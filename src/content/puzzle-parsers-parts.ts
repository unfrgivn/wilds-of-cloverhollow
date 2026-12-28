import type {
  Direction, GrapplePostDef, PuzzleGoalDef, ResonanceBellDef, SteppingStoneGroupDef, VineBridgeDef,
} from "../core";
import {
  array, direction, field, isInteger, nonEmptyString, number, point, polygon, record,
} from "./parsers";
import {
  isBellStyle, isBridgeStyle, isGrappleKind, optionalBoolean, optionalNonEmptyString,
  optionalPositive, optionalStringList,
} from "./puzzle-element-parsers";

export function optionalNonNegativeInt(
  source: Record<string, unknown>, key: string, file: string, label: string,
): number | undefined {
  const item = source[key];
  if (item === undefined) return undefined;
  field(isInteger(item) && item >= 0, file, label);
  return item;
}

export function parseBells(value: unknown, file: string): ResonanceBellDef[] | undefined {
  if (value === undefined) return undefined;
  field(array(value), file, "puzzles.bells");
  return value.map((item, index) => {
    const label = `puzzles.bells[${index}]`;
    field(record(item), file, label);
    const id = nonEmptyString(item, "id", file, `${label}.id`);
    const x = number(item, "x", file, `${label}.x`);
    const y = number(item, "y", file, `${label}.y`);
    const rawSeq = item.sequence;
    field(array(rawSeq) && rawSeq.length > 0 &&
      rawSeq.every((note): note is Direction => direction(note)), file, `${label}.sequence`);
    const hintLabel = optionalNonEmptyString(item, "hintLabel", file, `${label}.hintLabel`);
    const radius = optionalPositive(item, "radius", file, `${label}.radius`);
    const rawStyle = item.style;
    field(rawStyle === undefined || isBellStyle(rawStyle), file, `${label}.style`);
    const clueFrom = optionalNonEmptyString(item, "clueFrom", file, `${label}.clueFrom`);
    const fluteless = optionalNonEmptyString(item, "fluteless", file, `${label}.fluteless`);
    return {
      id, x, y, sequence: [...rawSeq],
      ...(clueFrom === undefined ? {} : { clueFrom }),
      ...(fluteless === undefined ? {} : { fluteless }),
      ...(hintLabel === undefined ? {} : { hintLabel }),
      ...(radius === undefined ? {} : { radius }),
      ...(rawStyle === undefined ? {} : { style: rawStyle }),
    };
  });
}

export function parseGrapples(value: unknown, file: string): GrapplePostDef[] | undefined {
  if (value === undefined) return undefined;
  field(array(value), file, "puzzles.grapples");
  return value.map((item, index) => {
    const label = `puzzles.grapples[${index}]`;
    field(record(item), file, label);
    const id = nonEmptyString(item, "id", file, `${label}.id`);
    field(isGrappleKind(item.kind), file, `${label}.kind`);
    const x = number(item, "x", file, `${label}.x`);
    const y = number(item, "y", file, `${label}.y`);
    const range = optionalPositive(item, "range", file, `${label}.range`);
    const requiresLasso = optionalBoolean(item, "requiresLasso", file, `${label}.requiresLasso`);
    const rawLandA = item.landA;
    const rawLandB = item.landB;
    field(rawLandA === undefined || point(rawLandA), file, `${label}.landA`);
    field(rawLandB === undefined || point(rawLandB), file, `${label}.landB`);
    if (item.kind === "swing") {
      field(rawLandA !== undefined && rawLandB !== undefined, file, `${label}.landA/landB`);
    }
    return {
      id,
      kind: item.kind,
      x,
      y,
      ...(range === undefined ? {} : { range }),
      ...(requiresLasso === undefined ? {} : { requiresLasso }),
      ...(rawLandA === undefined ? {} : { landA: { x: rawLandA.x, y: rawLandA.y } }),
      ...(rawLandB === undefined ? {} : { landB: { x: rawLandB.x, y: rawLandB.y } }),
    };
  });
}

export function parseBridges(value: unknown, file: string): VineBridgeDef[] | undefined {
  if (value === undefined) return undefined;
  field(array(value), file, "puzzles.bridges");
  return value.map((item, index) => {
    const label = `puzzles.bridges[${index}]`;
    field(record(item), file, label);
    const id = nonEmptyString(item, "id", file, `${label}.id`);
    const rawStyle = item.style;
    field(rawStyle === undefined || isBridgeStyle(rawStyle), file, `${label}.style`);
    const opensOn = nonEmptyString(item, "opensOn", file, `${label}.opensOn`);
    field(polygon(item.polygon), file, `${label}.polygon`);
    const rawVisual = item.visualPoint;
    field(rawVisual === undefined || point(rawVisual), file, `${label}.visualPoint`);
    const encloses = item.encloses;
    field(encloses === undefined || polygon(encloses), file, `${label}.encloses`);
    return {
      id,
      ...(rawStyle === undefined ? {} : { style: rawStyle }),
      opensOn,
      polygon: item.polygon,
      ...(encloses === undefined ? {} : { encloses }),
      ...(rawVisual === undefined ? {} : { visualPoint: { x: rawVisual.x, y: rawVisual.y } }),
    };
  });
}

export function parseSteppingStones(
  value: unknown,
  file: string,
): SteppingStoneGroupDef[] | undefined {
  if (value === undefined) return undefined;
  field(array(value), file, "puzzles.steppingStones");
  return value.map((item, index) => {
    const label = `puzzles.steppingStones[${index}]`;
    field(record(item), file, label);
    const id = nonEmptyString(item, "id", file, `${label}.id`);
    field(polygon(item.gapPolygon), file, `${label}.gapPolygon`);
    const rawStones = item.stones;
    field(
      array(rawStones) && rawStones.length > 0 && rawStones.every(point),
      file,
      `${label}.stones`,
    );
    const lanternRange = optionalPositive(item, "lanternRange", file, `${label}.lanternRange`);
    const permanentOnPuzzle = optionalNonEmptyString(
      item,
      "permanentOnPuzzle",
      file,
      `${label}.permanentOnPuzzle`,
    );
    const overridesCrossing = optionalNonEmptyString(
      item,
      "overridesCrossing",
      file,
      `${label}.overridesCrossing`,
    );
    return {
      id,
      gapPolygon: item.gapPolygon,
      stones: rawStones.map((stone) => ({ x: stone.x, y: stone.y })),
      ...(lanternRange === undefined ? {} : { lanternRange }),
      ...(permanentOnPuzzle === undefined ? {} : { permanentOnPuzzle }),
      ...(overridesCrossing === undefined ? {} : { overridesCrossing }),
    };
  });
}

export function parseGoals(value: unknown, file: string): PuzzleGoalDef[] | undefined {
  if (value === undefined) return undefined;
  field(array(value), file, "puzzles.goals");
  return value.map((item, index) => {
    const label = `puzzles.goals[${index}]`;
    field(record(item), file, label);
    const id = nonEmptyString(item, "id", file, `${label}.id`);
    const list = (key: string) => optionalStringList(item, key, file, `${label}.${key}`);
    const requirePlates = list("requirePlates");
    const requireReceivers = list("requireReceivers");
    const requireBells = list("requireBells");
    const requireLevers = list("requireLevers");
    const requireSteppingStones = list("requireSteppingStones");
    const requirePuzzles = list("requirePuzzles");
    const totalReqs =
      (requirePlates?.length ?? 0) +
      (requireReceivers?.length ?? 0) +
      (requireBells?.length ?? 0) +
      (requireLevers?.length ?? 0) +
      (requireSteppingStones?.length ?? 0) +
      (requirePuzzles?.length ?? 0);
    const minPartySize = item.minPartySize;
    field(
      minPartySize === undefined || (isInteger(minPartySize) && minPartySize >= 1),
      file,
      `${label}.minPartySize`,
    );
    field(totalReqs > 0 || minPartySize !== undefined, file, `${label} (at least one requirement)`);
    const inkVariable = optionalNonEmptyString(item, "inkVariable", file, `${label}.inkVariable`);
    const rewardCoins = optionalNonNegativeInt(item, "rewardCoins", file, `${label}.rewardCoins`);
    const rewardSnacks = optionalNonNegativeInt(
      item,
      "rewardSnacks",
      file,
      `${label}.rewardSnacks`,
    );
    const rewardScraps = optionalNonNegativeInt(
      item,
      "rewardScraps",
      file,
      `${label}.rewardScraps`,
    );
    const knot = optionalNonEmptyString(item, "knot", file, `${label}.knot`);
    return {
      id,
      ...(knot === undefined ? {} : { knot }),
      ...(requirePlates === undefined ? {} : { requirePlates }),
      ...(requireReceivers === undefined ? {} : { requireReceivers }),
      ...(requireBells === undefined ? {} : { requireBells }),
      ...(requireLevers === undefined ? {} : { requireLevers }),
      ...(requireSteppingStones === undefined ? {} : { requireSteppingStones }),
      ...(requirePuzzles === undefined ? {} : { requirePuzzles }),
      ...(minPartySize === undefined ? {} : { minPartySize }),
      ...(inkVariable === undefined ? {} : { inkVariable }),
      ...(rewardCoins === undefined ? {} : { rewardCoins }),
      ...(rewardSnacks === undefined ? {} : { rewardSnacks }),
      ...(rewardScraps === undefined ? {} : { rewardScraps }),
    };
  });
}

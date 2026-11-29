import type {
  AreaPuzzles,
  Direction,
  GrapplePostDef,
  PuzzleGoalDef,
  ResonanceBellDef,
  SteppingStoneGroupDef,
  VineBridgeDef,
} from "../core";
import {
  array,
  direction,
  field,
  isInteger,
  nonEmptyString,
  number,
  point,
  polygon,
  record,
} from "./parsers";
import {
  isBellStyle,
  isBridgeStyle,
  isGrappleKind,
  optionalBoolean,
  optionalNonEmptyString,
  optionalPositive,
  optionalStringList,
  parseEmitters,
  parseMirrors,
  parsePlates,
  parsePushables,
  parseReceivers,
  parseUniqueIds,
} from "./puzzle-element-parsers";

function optionalNonNegativeInt(
  source: Record<string, unknown>,
  key: string,
  file: string,
  label: string,
): number | undefined {
  const item = source[key];
  if (item === undefined) return undefined;
  field(isInteger(item) && item >= 0, file, label);
  return item;
}

function parseBells(value: unknown, file: string): ResonanceBellDef[] | undefined {
  if (value === undefined) return undefined;
  field(array(value), file, "puzzles.bells");
  return value.map((item, index) => {
    const label = `puzzles.bells[${index}]`;
    field(record(item), file, label);
    const id = nonEmptyString(item, "id", file, `${label}.id`);
    const x = number(item, "x", file, `${label}.x`);
    const y = number(item, "y", file, `${label}.y`);
    const rawSeq = item.sequence;
    field(
      array(rawSeq) &&
        rawSeq.length > 0 &&
        rawSeq.every((note): note is Direction => direction(note)),
      file,
      `${label}.sequence`,
    );
    const hintLabel = optionalNonEmptyString(item, "hintLabel", file, `${label}.hintLabel`);
    const radius = optionalPositive(item, "radius", file, `${label}.radius`);
    const rawStyle = item.style;
    field(rawStyle === undefined || isBellStyle(rawStyle), file, `${label}.style`);
    return {
      id,
      x,
      y,
      sequence: [...rawSeq],
      ...(hintLabel === undefined ? {} : { hintLabel }),
      ...(radius === undefined ? {} : { radius }),
      ...(rawStyle === undefined ? {} : { style: rawStyle }),
    };
  });
}

function parseGrapples(value: unknown, file: string): GrapplePostDef[] | undefined {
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

function parseBridges(value: unknown, file: string): VineBridgeDef[] | undefined {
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
    return {
      id,
      ...(rawStyle === undefined ? {} : { style: rawStyle }),
      opensOn,
      polygon: item.polygon,
      ...(rawVisual === undefined ? {} : { visualPoint: { x: rawVisual.x, y: rawVisual.y } }),
    };
  });
}

function parseSteppingStones(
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

function parseGoals(value: unknown, file: string): PuzzleGoalDef[] | undefined {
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
    return {
      id,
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

export function parseAreaPuzzles(
  value: unknown,
  file: string,
  crossingIds?: ReadonlySet<string>,
): AreaPuzzles | undefined {
  if (value === undefined) return undefined;
  field(record(value) && !Array.isArray(value), file, "puzzles");

  const pushables = parsePushables(value.pushables, file);
  const plates = parsePlates(value.plates, file);
  const emitters = parseEmitters(value.emitters, file);
  const mirrors = parseMirrors(value.mirrors, file);
  const receivers = parseReceivers(value.receivers, file);
  const bells = parseBells(value.bells, file);
  const grapples = parseGrapples(value.grapples, file);
  const bridges = parseBridges(value.bridges, file);
  const steppingStones = parseSteppingStones(value.steppingStones, file);
  const goals = parseGoals(value.goals, file);

  const ids = (list: readonly { id: string }[] | undefined, section: string): Set<string> =>
    parseUniqueIds((list ?? []).map((item) => item.id), file, section);
  ids(pushables, "puzzles.pushables");
  const plateIds = ids(plates, "puzzles.plates");
  ids(emitters, "puzzles.emitters");
  ids(mirrors, "puzzles.mirrors");
  const receiverIds = ids(receivers, "puzzles.receivers");
  const bellIds = ids(bells, "puzzles.bells");
  const grappleIds = ids(grapples, "puzzles.grapples");
  ids(bridges, "puzzles.bridges");
  const steppingIds = ids(steppingStones, "puzzles.steppingStones");
  const goalIds = ids(goals, "puzzles.goals");

  for (const bridge of bridges ?? []) {
    field(goalIds.has(bridge.opensOn), file, `puzzles.bridges.${bridge.id}.opensOn`);
  }
  for (const group of steppingStones ?? []) {
    if (group.permanentOnPuzzle !== undefined) {
      field(
        goalIds.has(group.permanentOnPuzzle),
        file,
        `puzzles.steppingStones.${group.id}.permanentOnPuzzle`,
      );
    }
    if (group.overridesCrossing !== undefined && crossingIds !== undefined) {
      field(
        crossingIds.has(group.overridesCrossing),
        file,
        `puzzles.steppingStones.${group.id}.overridesCrossing`,
      );
    }
  }
  for (const goal of goals ?? []) {
    const checkRefs = (refs: readonly string[] | undefined, known: Set<string>, key: string) => {
      for (const id of refs ?? []) {
        field(known.has(id), file, `puzzles.goals.${goal.id}.${key} (${id})`);
      }
    };
    checkRefs(goal.requirePlates, plateIds, "requirePlates");
    checkRefs(goal.requireReceivers, receiverIds, "requireReceivers");
    checkRefs(goal.requireBells, bellIds, "requireBells");
    checkRefs(goal.requireLevers, grappleIds, "requireLevers");
    checkRefs(goal.requireSteppingStones, steppingIds, "requireSteppingStones");
    for (const id of goal.requirePuzzles ?? []) {
      field(
        id !== goal.id && goalIds.has(id),
        file,
        `puzzles.goals.${goal.id}.requirePuzzles (${id})`,
      );
    }
  }

  return {
    ...(pushables === undefined ? {} : { pushables }),
    ...(plates === undefined ? {} : { plates }),
    ...(emitters === undefined ? {} : { emitters }),
    ...(mirrors === undefined ? {} : { mirrors }),
    ...(receivers === undefined ? {} : { receivers }),
    ...(bells === undefined ? {} : { bells }),
    ...(grapples === undefined ? {} : { grapples }),
    ...(bridges === undefined ? {} : { bridges }),
    ...(steppingStones === undefined ? {} : { steppingStones }),
    ...(goals === undefined ? {} : { goals }),
  };
}

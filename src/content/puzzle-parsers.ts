import type { AreaPuzzles } from "../core";
import { field, record } from "./parsers";
import {
  parseEmitters, parseMirrors, parsePlates, parsePushables, parseReceivers, parseUniqueIds,
} from "./puzzle-element-parsers";
import {
  parseBells, parseBridges, parseGoals, parseGrapples, parseSteppingStones,
} from "./puzzle-parsers-parts";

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
  const checkAfter = (after: string | undefined, label: string): void => {
    field(after === undefined || goalIds.has(after), file, label);
  };
  for (const bell of bells ?? []) checkAfter(bell.clueFrom, `puzzles.bells.${bell.id}.clueFrom`);
  for (const def of pushables ?? []) {
    checkAfter(def.settled?.after, `puzzles.pushables.${def.id}.settled.after`);
  }
  for (const def of mirrors ?? []) {
    checkAfter(def.settled?.after, `puzzles.mirrors.${def.id}.settled.after`);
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

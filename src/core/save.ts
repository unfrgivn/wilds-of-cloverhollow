import type { State } from "./types";
import { levelForXp } from "./levels";
import { isState, record, unnoticed } from "./save-validate";

export type SaveData = { version: 11; state: State };

// A save is accepted only if it has exactly the shape of a real state: every
// key of `template` (a fresh game state) present with the same primitive type,
// all the way down. Slots that are null in the template (battle, dialogue,
// transition) may hold null or an object. Arrays are checked element by
// element against the template's first element (the party, its trails), and
// the recurring critters against `wildShape`. Anything else is an old or
// broken save, and the game starts fresh rather than crashing later. The one
// exception is content growing: see the critters merge in parseSave.
export function parseSave(json: string, template: State,
  experienceBySpecies: Record<string, number> = {}, thresholds: number[] = [0]): State | null {
  try {
    const value: unknown = JSON.parse(json);
    if (!record(value) || typeof value.version !== "number" || !record(value.state)) return null;
    // Older saves since Milestone 28 carry on, gaining what later versions
    // added as a new game starts it: version 5 had no arcade game or prizes,
    // version 6 no tickets, version 7 no calm counts (they count from then on).
    const upgrades: Record<number, Record<string, unknown>> = {
      5: { arcade: null, prizes: [], tickets: 0, calms: {} },
      6: { tickets: 0, calms: {} },
      7: { calms: {} },
      8: { finale: null },
      9: { xp: 0 },
      10: {},
      11: {},
    };
    const added = upgrades[value.version];
    if (added === undefined) return null;
    const earned = record(value.state.calms)
      ? Object.entries(value.state.calms).reduce((total, [species, count]) =>
        total + (typeof count === "number" && Number.isInteger(count) && count > 0
          ? count * (experienceBySpecies[species] ?? 0) : 0), 0)
      : 0;
    const upgradedXp = value.version < 10 ? earned
      : typeof value.state.xp === "number" ? value.state.xp : -1;
    const faeLevel = levelForXp({ thresholds, stats: { lifeBase: 0, lifeEvery: 1, guardEvery: 1,
      commands: { soothe: { powerBase: 0, powerPerLevel: 0, magicBase: 0, magicPerLevel: 1 } } },
      critters: {} }, upgradedXp);
    const friendXp = thresholds[Math.max(0, Math.min(thresholds.length - 1, faeLevel - 1))] ?? 0;
    const oldParty = Array.isArray(value.state.party) ? value.state.party : [];
    const saved: Record<string, unknown> = {
      ...value.state,
      ...added,
      ...(value.version < 10 ? {
        xp: upgradedXp,
        party: oldParty.map((member) => record(member) ? { ...member, xp: friendXp } : member),
      } : {}),
      ...(value.version < 8 ? { wild: unnoticed(value.state.wild) } : {}),
    };
    if (saved.battle !== null || saved.arcade !== null || saved.finale !== null) return null;
    if (saved.cutscene !== undefined && saved.cutscene !== null) return null;
    if (
      saved.puzzleArea !== undefined &&
      (!record(saved.puzzleArea) || Array.isArray(saved.puzzleArea))
    ) {
      return null;
    }
    if ("puzzleArea" in saved) delete saved.puzzleArea;
    if (
      saved.playground !== undefined &&
      (!record(saved.playground) || Array.isArray(saved.playground))
    ) {
      return null;
    }
    if ("playground" in saved) delete saved.playground;
    // Set pieces added by later content start as they would in a new game, so
    // new content never throws a save away.
    const state = record(saved.critters)
      ? { ...saved, critters: { ...template.critters, ...saved.critters } }
      : saved;
    return isState(state, template) ? state : null;
  } catch {
    return null;
  }
}

export function serializeSave(state: State): string {
  if (state.puzzleArea === undefined && state.playground === undefined) {
    return JSON.stringify({ version: 11, state } satisfies SaveData);
  }
  const { puzzleArea: _puzzleArea, playground: _playground, ...persisted } = state;
  return JSON.stringify({ version: 11, state: persisted } satisfies SaveData);
}

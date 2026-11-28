import type { State, Wild } from "./types";
import { validEncoreRecord } from "./encore";
import { isClubhouseSwatchId } from "./decor";
import { validGardenState, validSeedPouch } from "./garden";
import { levelForXp } from "./levels";
import { validToolTiers } from "./workbench";

export type SaveData = { version: 11; state: State };

function record(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

// A recurring critter's shape. A new game's template has none out (it starts
// in the bedroom), so there is no template element to check them against.
const wildShape: Wild = {
  kind: "",
  den: 0,
  mood: "chaos",
  x: 0,
  y: 0,
  target: { x: 0, y: 0 },
  pauseTicks: 0,
  cooldownTicks: 0,
  facing: "down",
  moving: false,
  notice: 0,
};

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

// Before version 8 no recurring critter had a notice count: none had
// noticed Fae.
function unnoticed(wild: unknown): unknown {
  return Array.isArray(wild)
    ? wild.map((item: unknown) => (record(item) ? { ...item, notice: 0 } : item))
    : wild;
}

function sameShape(template: unknown, value: unknown): boolean {
  if (template === null) return value === null || record(value);
  if (Array.isArray(template)) {
    if (!Array.isArray(value)) return false;
    const [first] = template;
    return first === undefined || value.every((item) => sameShape(first, item));
  }
  if (record(template)) {
    if (!record(value)) return false;
    return Object.entries(template).every(([key, child]) => sameShape(child, value[key]));
  }
  return typeof template === typeof value;
}

function validCounts(value: unknown, max: number): boolean {
  if (value === undefined) return true;
  if (!record(value) || Array.isArray(value)) return false;
  return Object.entries(value).every(
    ([id, count]) =>
      /^[a-z][a-z0-9-]*$/.test(id) &&
      typeof count === "number" &&
      Number.isInteger(count) &&
      count >= 1 &&
      count <= max,
  );
}

function validFlags(value: unknown): boolean {
  if (value === undefined) return true;
  if (!record(value) || Array.isArray(value)) return false;
  return Object.entries(value).every(
    ([id, flag]) => /^[a-z][a-z0-9-]*$/.test(id) && typeof flag === "boolean",
  );
}

function validOptionalPoint(value: unknown): boolean {
  if (value === undefined) return true;
  return record(value) && !Array.isArray(value) &&
    typeof value.x === "number" && Number.isFinite(value.x) &&
    typeof value.y === "number" && Number.isFinite(value.y);
}

function validCutscenesSeen(value: unknown): boolean {
  if (value === undefined) return true;
  return Array.isArray(value) && value.every(
    (id) => typeof id === "string" && /^[a-z][a-z0-9-]*$/.test(id),
  );
}

const DECOR_KEYS: ReadonlySet<string> = new Set([
  "swatch",
  "unlockedSwatches",
  "pedestals",
  "bedroomSlots",
  "visitorOffset",
  "fishTraded",
]);

function validDecor(value: unknown): boolean {
  if (value === undefined) return true;
  if (!record(value) || Array.isArray(value)) return false;
  for (const key of Object.keys(value)) {
    if (!DECOR_KEYS.has(key)) return false;
  }
  if (value.swatch !== undefined && !isClubhouseSwatchId(value.swatch)) return false;
  if (
    value.unlockedSwatches !== undefined &&
    (!Array.isArray(value.unlockedSwatches) ||
      !value.unlockedSwatches.every((item) => isClubhouseSwatchId(item)))
  )
    return false;
  if (value.pedestals !== undefined && typeof value.pedestals !== "boolean") return false;
  if (
    value.bedroomSlots !== undefined &&
    (!Array.isArray(value.bedroomSlots) ||
      value.bedroomSlots.length > 16 ||
      !value.bedroomSlots.every(
        (item) => typeof item === "string" && /^[a-z][a-z0-9-]*$/.test(item),
      ))
  )
    return false;
  if (
    value.visitorOffset !== undefined &&
    (typeof value.visitorOffset !== "number" ||
      !Number.isInteger(value.visitorOffset) ||
      value.visitorOffset < 0 ||
      value.visitorOffset > 9999)
  )
    return false;
  if (
    value.fishTraded !== undefined &&
    (typeof value.fishTraded !== "number" ||
      !Number.isInteger(value.fishTraded) ||
      value.fishTraded < 0 ||
      value.fishTraded > 99999)
  )
    return false;
  return true;
}

function validOptionalBadgeIds(value: unknown): value is string[] | undefined {
  if (value === undefined) return true;
  if (!Array.isArray(value) || value.length > 64) return false;
  const seen = new Set<string>();
  for (const item of value) {
    if (typeof item !== "string" || !/^[a-z][a-z0-9-]*$/.test(item) || seen.has(item)) {
      return false;
    }
    seen.add(item);
  }
  return true;
}

function validBadges(badges: unknown, equippedBadges: unknown): boolean {
  if (!validOptionalBadgeIds(badges) || !validOptionalBadgeIds(equippedBadges)) return false;
  if (equippedBadges === undefined || equippedBadges.length === 0) return true;
  if (badges === undefined) return false;
  const owned = new Set(badges);
  return equippedBadges.every((id) => owned.has(id));
}

function validOptionalInt(value: unknown, min: number, max: number): boolean {
  return value === undefined ||
    (typeof value === "number" && Number.isInteger(value) && value >= min && value <= max);
}

function isState(value: unknown, template: State): value is State {
  return sameShape(template, value) && record(value) && Array.isArray(value.wild) &&
    value.wild.every((item) =>
      sameShape(wildShape, item) && record(item) && validOptionalPoint(item.home)) &&
    Array.isArray(value.party) &&
    value.party.every((member) =>
      record(member) &&
      validOptionalInt(member.life, 0, 99) &&
      validOptionalInt(member.energy, 0, 99) &&
      validOptionalInt(member.magic, 0, 99)) &&
    validOptionalInt(value.life, 0, 99) &&
    validOptionalInt(value.energy, 0, 99) &&
    validOptionalInt(value.magic, 0, 99) &&
    validCounts(value.treats, 99) &&
    validCounts(value.caughtFish, 9999) &&
    validCutscenesSeen(value.cutscenesSeen) &&
    validEncoreRecord(value.encore) &&
    validFlags(value.puzzles) &&
    validDecor(value.decor) &&
    validGardenState(value.garden) &&
    validToolTiers(value.toolTiers) &&
    validSeedPouch(value.seedPouch) &&
    validBadges(value.badges, value.equippedBadges);
}

export function serializeSave(state: State): string {
  if (state.puzzleArea === undefined && state.playground === undefined) {
    return JSON.stringify({ version: 11, state } satisfies SaveData);
  }
  const { puzzleArea: _puzzleArea, playground: _playground, ...persisted } = state;
  return JSON.stringify({ version: 11, state: persisted } satisfies SaveData);
}

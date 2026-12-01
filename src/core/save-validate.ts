import type { State, Wild } from "./types";
import { isClubhouseSwatchId } from "./decor";
import { validEncoreRecord } from "./encore";
import { validGardenState, validSeedPouch } from "./garden";
import { validToolTiers } from "./workbench";

export function record(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

// A recurring critter's shape. A new game's template has none out (it starts
// in the bedroom), so there is no template element to check them against.
const wildShape: Wild = {
  kind: "", den: 0, mood: "chaos", x: 0, y: 0, target: { x: 0, y: 0 },
  pauseTicks: 0, cooldownTicks: 0, facing: "down", moving: false, notice: 0,
};

// Before version 8 no recurring critter had a notice count: none had noticed Fae.
export function unnoticed(wild: unknown): unknown {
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
  "swatch", "unlockedSwatches", "pedestals", "bedroomSlots", "visitorOffset", "fishTraded",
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
  ) return false;
  if (value.pedestals !== undefined && typeof value.pedestals !== "boolean") return false;
  if (
    value.bedroomSlots !== undefined &&
    (!Array.isArray(value.bedroomSlots) ||
      value.bedroomSlots.length > 16 ||
      !value.bedroomSlots.every(
        (item) => typeof item === "string" && /^[a-z][a-z0-9-]*$/.test(item),
      ))
  ) return false;
  if (
    value.visitorOffset !== undefined &&
    (typeof value.visitorOffset !== "number" ||
      !Number.isInteger(value.visitorOffset) ||
      value.visitorOffset < 0 ||
      value.visitorOffset > 9999)
  ) return false;
  if (
    value.fishTraded !== undefined &&
    (typeof value.fishTraded !== "number" ||
      !Number.isInteger(value.fishTraded) ||
      value.fishTraded < 0 ||
      value.fishTraded > 99999)
  ) return false;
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

export function isState(value: unknown, template: State): value is State {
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

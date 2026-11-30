import { runInk, storyHasKnot } from "../core/ink";
import {
  array, checkSpec, field, gradeMap, integer, integerIn, isPositive, nonEmptyString, nonNegative,
  optionalString, pointField, positive, record, string, strings,
} from "./parsers";
import type {
  Area, BattleContent, Critter, CritterBodyFrame, Den, FeelingId, FriendCommand, Grade,
  PartyContent, Recurring, StickerCatalogue, WindUp,
} from "../core";

const feelingIds: FeelingId[] = ["zoomy", "curious", "bored", "grumpy", "hungry"];
const bodyFrames: CritterBodyFrame[] = [
  "chaos_idle_01", "chaos_burst_01", "soothed_01", "calm_idle_01",
];
export function isFeelingId(value: unknown): value is FeelingId {
  return feelingIds.some((id) => id === value);
}
function isBodyFrame(value: unknown): value is CritterBodyFrame {
  return bodyFrames.some((frame) => frame === value);
}
function critterFeelings(value: unknown, file: string): FeelingId[] {
  field(Array.isArray(value) && value.length > 0 && value.every(isFeelingId) &&
    new Set(value).size === value.length, file, "feelings");
  return [...value];
}
function critterFacesRight(value: unknown, file: string): Critter["facesRight"] {
  if (value === undefined) return undefined;
  if (value === "all") return "all";
  field(Array.isArray(value) && value.length > 0 && value.every(isBodyFrame) &&
    new Set(value).size === value.length, file, "facesRight");
  return [...value];
}
function facesRightKey(value: Critter["facesRight"]): string {
  return value === undefined ? "none" : value === "all" ? "all" : [...value].sort().join(",");
}
function critterWindUp(value: unknown, file: string, feelings: number): WindUp | null {
  if (value === undefined || value === null) return null;
  field(record(value), file, "windUp");
  const start = integerIn(value, "start", 2, file, "windUp.start");
  const every = integer(value, "every", file, "windUp.every");
  const bubbles = integerIn(value, "bubbles", 1, file, "windUp.bubbles");
  field(bubbles <= feelings, file, "windUp.bubbles");
  field(every > bubbles, file, "windUp.every");
  const lines = value.lines;
  field(record(lines), file, "windUp.lines");
  const line = (key: string): string => nonEmptyString(lines, key, file, `windUp.lines.${key}`);
  return {
    start, every, bubbles,
    lines: { start: line("start"), puffing: line("puffing"), fizzle: line("fizzle") },
  };
}

export function parseRecurring(value: unknown, file: string): Recurring | undefined {
  if (value === undefined) return undefined;
  field(record(value), file, "recurring");
  const after = optionalString(value, "after", file, "recurring.after");
  const until = optionalString(value, "until", file, "recurring.until");
  const dens = value.dens;
  field(array(dens) && dens.length > 0, file, "recurring.dens");
  return {
    ...(after === undefined ? {} : { after }), ...(until === undefined ? {} : { until }),
    dens: dens.map((den: unknown, index): Den => {
      const name = `recurring.dens.${index}`;
      field(record(den), file, name);
      const pt = pointField(den, "point", file, `${name}.point`);
      const radius = positive(den, "radius", file, `${name}.radius`);
      const kinds = den.kinds;
      field(strings(kinds) && kinds.length > 0, file, `${name}.kinds`);
      const chance = den.chance ?? 1;
      field(isPositive(chance) && chance <= 1, file, `${name}.chance`);
      const denAfter = optionalString(den, "after", file, `${name}.after`);
      return {
        point: pt, radius, kinds: [...kinds], chance,
        ...(denAfter === undefined ? {} : { after: denAfter }),
      };
    }),
  };
}

export function talkErrors(
  story: Record<string, unknown>, ink: string, critters: Critter[],
): string[] {
  return critters.flatMap((critter) => {
    if (critter.talk === null) return [];
    const errors: string[] = [];
    for (const knot of critter.talk.knots) {
      if (!storyHasKnot(story, knot)) {
        errors.push(`critter ${critter.id}: unknown talk knot ${knot}`);
        continue;
      }
      const opening = runInk(story, ink, { type: "start", knot });
      opening.choices.forEach((_, index) => {
        const answer = runInk(story, opening.ink, { type: "choose", index });
        const grades = answer.line?.tags.filter(
          (tag) => /^grade:\s*(great|good|miss)\s*$/.test(tag.trim()),
        ) ?? [];
        if (grades.length !== 1)
          errors.push(`critter ${critter.id}: ${knot} choice ${index} must have exactly one grade`);
      });
    }
    return errors;
  });
}

export function parseCritter(value: unknown, file: string): Critter {
  field(record(value), file, "object");
  const text = (object: Record<string, unknown>, key: string): string => string(object, key, file);
  const nonNeg = (object: Record<string, unknown>, key: string): number =>
    nonNegative(object, key, file);
  const toyScale = value.toyScale === undefined ? 1 : value.toyScale;
  field(isPositive(toyScale), file, "toyScale");
  const level = integerIn(value, "level", 1, file, "level");
  field(level <= 99, file, "level");
  const calmPrompt = value.calmPrompt;
  field(calmPrompt === "Look" || calmPrompt === "Talk", file, "calmPrompt");
  const sticker = value.sticker;
  field(record(sticker), file, "sticker");
  const commands = value.commands;
  field(record(commands), file, "commands");
  const command = (commandName: string, keys: string[]): Record<string, number> => {
    const raw = commands[commandName];
    field(record(raw), file, `commands.${commandName}`);
    return Object.fromEntries(keys.map((key) => [key, nonNeg(raw, key)]));
  };
  const burst = value.burst;
  field(record(burst), file, "burst");
  const burstValue = {
    bigChance: nonNeg(burst, "bigChance"),
    check: checkSpec(burst.check, file, "burst.check"),
    ...(burst.big === undefined ? {} : { big: checkSpec(burst.big, file, "burst.big") }),
  };
  field(burstValue.bigChance <= 1, file, "burst.bigChance");
  if (burstValue.big !== undefined)
    field(burstValue.big.kind === burstValue.check.kind, file, "burst.big.kind");
  const lines = value.lines;
  field(record(lines), file, "lines");
  const line = (key: string): string => text(lines, key);
  const feelings = critterFeelings(value.feelings, file);
  const talkRaw = value.talk;
  let talk: Critter["talk"] = null;
  if (talkRaw !== undefined && talkRaw !== null) {
    field(record(talkRaw) && record(talkRaw.calm) && array(talkRaw.knots), file, "talk");
    const knots = talkRaw.knots;
    field(knots.length === 3 && knots.every((item) => typeof item === "string" && item.length > 0),
      file, "talk.knots");
    const calm = talkRaw.calm;
    const calmValue = (grade: Grade): number =>
      integerIn(calm, grade, 1, file, `talk.calm.${grade}`);
    const values = { great: calmValue("great"), good: calmValue("good"), miss: calmValue("miss") };
    field(values.great >= values.good && values.good >= values.miss, file, "talk.calm order");
    const talkAt = integerIn(talkRaw, "talkAt", 1, file, "talk.talkAt");
    field(talkAt < nonNeg(value, "calmMax"), file, "talk.talkAt");
    talk = {
      label: string(talkRaw, "label", file, "talk.label"),
      prompt: nonEmptyString(talkRaw, "prompt", file, "talk.prompt"), talkAt,
      knots: [String(knots[0] ?? ""), String(knots[1] ?? ""), String(knots[2] ?? "")],
      calm: values,
    };
  }
  const canRun = value.canRun ?? true;
  field(typeof canRun === "boolean", file, "canRun");
  const sootheRaw = command("soothe", ["calm", "great", "good"]);
  const snackRaw = command("snack", ["calm", "energy"]);
  const friendsRaw = commands.friends;
  field(record(friendsRaw), file, "commands.friends");
  const friends: Record<string, FriendCommand> = {};
  for (const [friendId, raw] of Object.entries(friendsRaw)) {
    field(record(raw), file, `commands.friends.${friendId}`);
    friends[friendId] = {
      calm: nonNeg(raw, "calm"), great: nonNeg(raw, "great"),
      good: nonNeg(raw, "good"), rest: nonNeg(raw, "rest"),
    };
  }
  const friendLinesRaw = lines.friends;
  field(record(friendLinesRaw), file, "lines.friends");
  const friendLines: Record<string, Record<Grade, string>> = {};
  for (const [friendId, raw] of Object.entries(friendLinesRaw))
    friendLines[friendId] = gradeMap(raw, file, `lines.friends.${friendId}`);
  const facesRight = critterFacesRight(value.facesRight, file);
  return {
    id: text(value, "id"), level, species: text(value, "species"), name: text(value, "name"),
    calmName: text(value, "calmName"), atlas: text(value, "atlas"),
    ...(facesRight === undefined ? {} : { facesRight }),
    auraCentre: pointField(value, "auraCentre", file),
    bodyCentre: pointField(value, "bodyCentre", file),
    figureHeight: nonNeg(value, "figureHeight"), toyScale,
    overworldHeight: nonNeg(value, "overworldHeight"), battleHeight: nonNeg(value, "battleHeight"),
    touchRadius: nonNeg(value, "touchRadius"), calmMax: nonNeg(value, "calmMax"),
    energyMax: nonNeg(value, "energyMax"), coins: nonNeg(value, "coins"),
    sticker: {
      id: text(sticker, "id"), name: text(sticker, "name"), frame: text(sticker, "frame"),
    },
    calmKnot: text(value, "calmKnot"), calmPrompt, feelings,
    commands: {
      soothe: {
        calm: nonNeg(sootheRaw, "calm"), great: nonNeg(sootheRaw, "great"),
        good: nonNeg(sootheRaw, "good"),
      },
      snack: { calm: nonNeg(snackRaw, "calm"), energy: nonNeg(snackRaw, "energy") }, friends,
    },
    burst: burstValue, windUp: critterWindUp(value.windUp, file, feelings.length), talk, canRun,
    lines: {
      intro: line("intro"), command: line("command"), snack: line("snack"), burst: line("burst"),
      soothe: gradeMap(lines.soothe, file, "lines.soothe"), friends: friendLines,
      burstResult: gradeMap(lines.burstResult, file, "lines.burstResult"),
      soothed: line("soothed"), rest: line("rest"), run: line("run"),
    },
  };
}

export function feelingErrors(
  battle: BattleContent, party: Record<string, PartyContent>,
): string[] {
  const friends = Object.values(party)
    .flatMap((member) => member.command === null ? [] : [member.command.id]);
  const commands = ["soothe", "snack", ...friends];
  return Object.entries(battle.feelings).flatMap(([id, f]) => commands.includes(f.answer)
    ? [] : [`content/battle.json: feelings.${id}.answer ${f.answer} isn't Soothe, ` +
      "Snack, or a friend's command"]);
}

// Critter kinds and where they're out (spec 8).
export function critterErrors(
  areas: Record<string, Area>, critters: Record<string, Critter>, stickers: StickerCatalogue,
): string[] {
  const errors: string[] = [];
  const placed = new Map<string, string>();
  for (const area of Object.values(areas))
    for (const piece of area.critters) {
      if (critters[piece.id] === undefined)
        errors.push(`${area.id}: set piece ${piece.id} isn't a critter kind`);
      const other = placed.get(piece.id);
      if (other !== undefined) errors.push(`${area.id}: set piece ${piece.id} is in ${other} too`);
      placed.set(piece.id, area.id);
    }
  const species = new Map<string, string>();
  const atlasFacing = new Map<string, { id: string; key: string }>();
  for (const kind of Object.values(critters)) {
    const sticker = species.get(kind.species);
    if (sticker !== undefined && sticker !== kind.sticker.id)
      errors.push(`critter ${kind.id}: species ${kind.species} has two stickers, ` +
        `${sticker} and ${kind.sticker.id}`);
    species.set(kind.species, kind.sticker.id);
    if (!stickers.catalogue.some((entry) => entry.id === kind.sticker.id))
      errors.push(`critter ${kind.id}: sticker ${kind.sticker.id} isn't in the album`);
    const facingKey = facesRightKey(kind.facesRight);
    const prev = atlasFacing.get(kind.atlas);
    if (prev !== undefined && prev.key !== facingKey)
      errors.push(`critter ${kind.id}: atlas ${kind.atlas} facesRight (${facingKey}) ` +
        `differs from ${prev.id} (${prev.key})`);
    atlasFacing.set(kind.atlas, { id: kind.id, key: facingKey });
  }
  for (const entry of stickers.catalogue)
    if (critters[entry.critter]?.sticker.id !== entry.id)
      errors.push(`sticker ${entry.id}: critter ${entry.critter} doesn't carry it`);
  if (stickers.catalogue.length > stickers.slots)
    errors.push(`stickers: ${stickers.catalogue.length} stickers for ${stickers.slots} slots`);
  for (const area of Object.values(areas)) {
    const { after, until, dens } = area.recurring ?? {};
    if (after !== undefined && !placed.has(after) && !species.has(after))
      errors.push(`${area.id}: recurring.after ${after} is neither a set piece nor a species`);
    if (until !== undefined && !placed.has(until) && !species.has(until))
      errors.push(`${area.id}: recurring.until ${until} is neither a set piece nor a species`);
    dens?.forEach((den, index) => {
      for (const kind of den.kinds)
        if (critters[kind] === undefined || placed.has(kind))
          errors.push(`${area.id}: den ${index} lists ${kind}, which isn't a recurring kind`);
      if (den.after !== undefined && !placed.has(den.after) && !species.has(den.after))
        errors.push(`${area.id}: den ${index} after ${den.after} is neither a set piece ` +
          "nor a species");
    });
    for (const npc of area.npcs)
      if (npc.visibleWhenCalmed !== undefined && critters[npc.visibleWhenCalmed] === undefined)
        errors.push(`${area.id}: npc ${npc.id} visibleWhenCalmed ${npc.visibleWhenCalmed} ` +
          "isn't a critter kind");
  }
  return errors;
}

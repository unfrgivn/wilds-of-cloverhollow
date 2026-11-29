import { runInk, storyHasKnot } from "../core/ink";
import {
  array, checkSpec, faeSideCheck, field, gradeMap, integer, integerIn, isPositive,
  nonEmptyString, nonNegative, optionalString, pointField, positive, record, string, strings,
} from "./parsers";
import { parseBattleRng } from "./battle-rng-parser";
import type {
  Area, BattleContent, Critter, Den, FeelingId, FriendCommand, Grade,
  PartyContent, Recurring, SharedCommandId, StickerCatalogue, WindUp,
} from "../core";
export { parseBadges } from "./badge-parsers";
export { parseBattleRng };
export {
  parseEncoreContent, parseLevels, parsePartyMember, parseStickers,
  parseTreatBaskets, parseTreats, partyErrors, partyJoinErrors,
} from "./progression-parsers";

// An area's recurring critters (spec 6): `after` / `until` (calmed() facts)
// and the dens, each `{ point, radius, kinds, chance?, after? }` with `chance`
// in (0, 1] and `after` a calmed() fact that keeps that one den quiet.
export function parseRecurring(value: unknown, file: string): Recurring | undefined {
  if (value === undefined) return undefined;
  field(record(value), file, "recurring");
  const after = optionalString(value, "after", file, "recurring.after");
  const until = optionalString(value, "until", file, "recurring.until");
  const dens = value.dens;
  field(array(dens) && dens.length > 0, file, "recurring.dens");
  return {
    ...(after === undefined ? {} : { after }),
    ...(until === undefined ? {} : { until }),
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
        point: pt,
        radius,
        kinds: [...kinds],
        chance,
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
  const id = text(value, "id");
  const level = integerIn(value, "level", 1, file, "level");
  field(level <= 99, file, "level");
  const species = text(value, "species");
  const name = text(value, "name");
  const calmName = text(value, "calmName");
  const atlas = text(value, "atlas");
  const calmKnot = text(value, "calmKnot");
  const calmPrompt = value.calmPrompt;
  field(calmPrompt === "Look" || calmPrompt === "Talk", file, "calmPrompt");
  const sticker = value.sticker;
  field(record(sticker), file, "sticker");
  const stickerValue = {
    id: text(sticker, "id"),
    name: text(sticker, "name"),
    frame: text(sticker, "frame"),
  };
  const commands = value.commands;
  field(record(commands), file, "commands");
  const command = (
    commandName: string,
    keys: string[],
  ): Record<string, number> => {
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
    field(
      knots.length === 3 && knots.every((item) => typeof item === "string" && item.length > 0),
      file, "talk.knots",
    );
    const calm = talkRaw.calm;
    const calmValue = (grade: Grade): number =>
      integerIn(calm, grade, 1, file, `talk.calm.${grade}`);
    const values = { great: calmValue("great"), good: calmValue("good"), miss: calmValue("miss") };
    field(values.great >= values.good && values.good >= values.miss, file, "talk.calm order");
    const talkAt = integerIn(talkRaw, "talkAt", 1, file, "talk.talkAt");
    field(talkAt < nonNeg(value, "calmMax"), file, "talk.talkAt");
    talk = {
      label: string(talkRaw, "label", file, "talk.label"),
      prompt: nonEmptyString(talkRaw, "prompt", file, "talk.prompt"),
      talkAt,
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
      calm: nonNeg(raw, "calm"),
      great: nonNeg(raw, "great"),
      good: nonNeg(raw, "good"),
      rest: nonNeg(raw, "rest"),
    };
  }
  const friendLinesRaw = lines.friends;
  field(record(friendLinesRaw), file, "lines.friends");
  const friendLines: Record<string, Record<Grade, string>> = {};
  for (const [friendId, raw] of Object.entries(friendLinesRaw))
    friendLines[friendId] = gradeMap(raw, file, `lines.friends.${friendId}`);
  return {
    id,
    level,
    species,
    name,
    calmName,
    atlas,
    auraCentre: pointField(value, "auraCentre", file),
    bodyCentre: pointField(value, "bodyCentre", file),
    figureHeight: nonNeg(value, "figureHeight"),
    toyScale,
    overworldHeight: nonNeg(value, "overworldHeight"),
    battleHeight: nonNeg(value, "battleHeight"),
    touchRadius: nonNeg(value, "touchRadius"),
    calmMax: nonNeg(value, "calmMax"),
    energyMax: nonNeg(value, "energyMax"),
    coins: nonNeg(value, "coins"),
    sticker: stickerValue,
    calmKnot,
    calmPrompt,
    feelings,
    commands: {
      soothe: {
        calm: nonNeg(sootheRaw, "calm"),
        great: nonNeg(sootheRaw, "great"),
        good: nonNeg(sootheRaw, "good"),
      },
      snack: {
        calm: nonNeg(snackRaw, "calm"),
        energy: nonNeg(snackRaw, "energy"),
      },
      friends,
    },
    burst: burstValue,
    windUp: critterWindUp(value.windUp, file, feelings.length),
    talk,
    canRun,
    lines: {
      intro: line("intro"),
      command: line("command"),
      soothe: gradeMap(lines.soothe, file, "lines.soothe"),
      friends: friendLines,
      snack: line("snack"),
      burst: line("burst"),
      burstResult: gradeMap(lines.burstResult, file, "lines.burstResult"),
      soothed: line("soothed"),
      rest: line("rest"),
      run: line("run"),
    },
  };
}

export function parseBattleContent(
  value: unknown,
  file: string,
): BattleContent {
  field(record(value) && record(value.commands), file, "commands");
  const hints = value.hints;
  field(
    record(hints) &&
      typeof hints.charge === "string" &&
      typeof hints.chain === "string" &&
      typeof hints.catch === "string" &&
      typeof hints.lean === "string" &&
      typeof hints.trace === "string" &&
      typeof hints.peekaboo === "string" &&
      typeof hints.echo === "string" &&
      hints.echo.trim().length > 0 &&
      typeof hints["which-one"] === "string" &&
      hints["which-one"].trim().length > 0 &&
      typeof hints.whack === "string" &&
      hints.whack.trim().length > 0 &&
      typeof hints["spin-snag"] === "string" &&
      hints["spin-snag"].trim().length > 0,
    file,
    "hints",
  );
  const commands = value.commands;
  function command(id: "soothe"): BattleContent["commands"]["soothe"];
  function command(id: "recover"): BattleContent["commands"]["recover"];
  function command(id: "snack"): BattleContent["commands"]["snack"];
  function command(id: "run"): BattleContent["commands"]["run"];
  function command(id: SharedCommandId): BattleContent["commands"][SharedCommandId] {
    const raw = commands[id];
    field(record(raw) && typeof raw.label === "string", file, `commands.${id}`);
    if (id === "soothe")
      return { label: raw.label, check: faeSideCheck(raw.check, file, "commands.soothe.check") };
    if (id === "recover") {
      field(raw.label.trim().length > 0, file, "commands.recover.label");
      return {
        label: raw.label,
        energy: integerIn(raw, "energy", 1, file, "commands.recover.energy"),
        magicCost: integerIn(raw, "magicCost", 0, file, "commands.recover.magicCost"),
      };
    }
    if (id === "snack") {
      field(typeof raw.snackDetail === "string", file, "commands.snack.snackDetail");
      return {
        label: raw.label,
        snackDetail: raw.snackDetail,
        magic: integerIn(raw, "magic", 0, file, "commands.snack.magic"),
      };
    }
    return { label: raw.label };
  }
  const rewards = value.rewards;
  field(
    record(rewards) && typeof rewards.sticker === "string" &&
      typeof rewards.coins === "string" && rewards.coins.includes("{coins}"),
    file,
    "rewards",
  );
  const toyAtlas = value.toyAtlas;
  field(typeof toyAtlas === "string" && toyAtlas.endsWith(".json"), file, "toyAtlas");
  const checksV2Atlas = value.checksV2Atlas;
  field(
    checksV2Atlas === undefined ||
      (typeof checksV2Atlas === "string" && checksV2Atlas.endsWith(".json")),
    file,
    "checksV2Atlas",
  );
  // All five feelings, each with its label and the command that answers it.
  const feelings = value.feelings;
  field(record(feelings) && Object.keys(feelings).every(isFeelingId), file, "feelings");
  const feeling = (id: FeelingId): { label: string; answer: string } => {
    const raw = feelings[id];
    field(record(raw) && typeof raw.label === "string" && raw.label !== "" &&
      typeof raw.answer === "string", file, `feelings.${id}`);
    return { label: raw.label, answer: raw.answer };
  };
  const feelingBonus = value.feelingBonus;
  field(typeof feelingBonus === "number" && Number.isInteger(feelingBonus) && feelingBonus >= 0,
    file, "feelingBonus");
  // Meeting a recurring critter (Milestone 51): lines that name it, the calm
  // a surprise is worth, and how many calms make a species old friends.
  const named = (raw: unknown, name: string): string => {
    field(typeof raw === "string" && raw.includes("{name}"), file, name);
    return raw;
  };
  const touch = value.firstTouch;
  field(record(touch) && record(touch.lines), file, "firstTouch");
  const surprise = integerIn(touch, "surprise", 1, file, "firstTouch.surprise");
  const sneak = integerIn(touch, "sneak", 1, file, "firstTouch.sneak");
  const friends = value.oldFriends;
  field(record(friends), file, "oldFriends");
  const calms = integerIn(friends, "calms", 1, file, "oldFriends.calms");
  const nonEmpty = (raw: unknown, name: string): string => {
    field(typeof raw === "string" && raw.trim().length > 0, file, name);
    return raw;
  };
  const togetherRaw = value.together;
  field(record(togetherRaw), file, "together");
  const chargeMax = integerIn(togetherRaw, "chargeMax", 1, file, "together.chargeMax");
  const togetherCheck = faeSideCheck(togetherRaw.check, file, "together.check");
  field(togetherCheck.kind === "chain", file, "together.check.kind");
  const togetherLines = gradeMap(togetherRaw.lines, file, "together.lines");
  field(
    togetherLines.great.trim().length > 0 &&
      togetherLines.good.trim().length > 0 &&
      togetherLines.miss.trim().length > 0,
    file,
    "together.lines",
  );
  const fluteRaw = value.fluteAssist;
  field(record(fluteRaw) && record(fluteRaw.lines), file, "fluteAssist");
  const lassoRaw = value.lassoAssist;
  field(record(lassoRaw) && record(lassoRaw.lines), file, "lassoAssist");
  return {
    toyAtlas,
    ...(checksV2Atlas === undefined ? {} : { checksV2Atlas }),
    hints: {
      charge: hints.charge,
      chain: hints.chain,
      catch: hints.catch,
      lean: hints.lean,
      trace: hints.trace,
      peekaboo: hints.peekaboo,
      echo: hints.echo,
      "which-one": hints["which-one"],
      whack: hints.whack,
      "spin-snag": hints["spin-snag"],
    },
    commands: {
      soothe: command("soothe"),
      recover: command("recover"),
      snack: command("snack"),
      run: command("run"),
    },
    feelings: {
      zoomy: feeling("zoomy"),
      curious: feeling("curious"),
      bored: feeling("bored"),
      grumpy: feeling("grumpy"),
      hungry: feeling("hungry"),
    },
    feelingBonus,
    firstTouch: {
      surprise, sneak,
      lines: {
        surprised: named(touch.lines.surprised, "firstTouch.lines.surprised"),
        sneak: named(touch.lines.sneak, "firstTouch.lines.sneak"),
        caught: named(touch.lines.caught, "firstTouch.lines.caught"),
        ambushed: named(touch.lines.ambushed, "firstTouch.lines.ambushed"),
      },
    },
    oldFriends: { calms, line: named(friends.line, "oldFriends.line") },
    rewards: { sticker: rewards.sticker, coins: rewards.coins },
    together: {
      chargeMax,
      label: nonEmpty(togetherRaw.label, "together.label"),
      hint: nonEmpty(togetherRaw.hint, "together.hint"),
      check: togetherCheck,
      lines: togetherLines,
    },
    fluteAssist: {
      pupCalm: integerIn(fluteRaw, "pupCalm", 1, file, "fluteAssist.pupCalm"),
      squirrelEnergy: integerIn(fluteRaw, "squirrelEnergy", 1, file, "fluteAssist.squirrelEnergy"),
      squirrelSoften: integerIn(fluteRaw, "squirrelSoften", 1, file, "fluteAssist.squirrelSoften"),
      bunnyCalm: integerIn(fluteRaw, "bunnyCalm", 1, file, "fluteAssist.bunnyCalm"),
      bunnyTogether: integerIn(fluteRaw, "bunnyTogether", 1, file, "fluteAssist.bunnyTogether"),
      lines: {
        pup: nonEmpty(fluteRaw.lines.pup, "fluteAssist.lines.pup"),
        squirrel: nonEmpty(fluteRaw.lines.squirrel, "fluteAssist.lines.squirrel"),
        bunny: nonEmpty(fluteRaw.lines.bunny, "fluteAssist.lines.bunny"),
        both: nonEmpty(fluteRaw.lines.both, "fluteAssist.lines.both"),
        pupBunny: nonEmpty(fluteRaw.lines.pupBunny, "fluteAssist.lines.pupBunny"),
        squirrelBunny: nonEmpty(fluteRaw.lines.squirrelBunny, "fluteAssist.lines.squirrelBunny"),
        all: nonEmpty(fluteRaw.lines.all, "fluteAssist.lines.all"),
      },
    },
    lassoAssist: {
      calm: integerIn(lassoRaw, "calm", 1, file, "lassoAssist.calm"),
      coins: integerIn(lassoRaw, "coins", 1, file, "lassoAssist.coins"),
      lines: {
        windUp: nonEmpty(lassoRaw.lines.windUp, "lassoAssist.lines.windUp"),
        snag: nonEmpty(lassoRaw.lines.snag, "lassoAssist.lines.snag"),
      },
    },
    rng: parseBattleRng(value.rng, file),
  };
}

const feelingIds: FeelingId[] = ["zoomy", "curious", "bored", "grumpy", "hungry"];
function isFeelingId(value: unknown): value is FeelingId {
  return feelingIds.some((id) => id === value);
}

// A critter kind's feelings (spec 8): one or more, none twice.
function critterFeelings(value: unknown, file: string): FeelingId[] {
  field(Array.isArray(value) && value.length > 0 && value.every(isFeelingId) &&
    new Set(value).size === value.length, file, "feelings");
  return [...value];
}

// A mini-boss's wind-up (spec 8, Milestone 50), or null without one: never on
// the first turn, at least one plain turn between two, and no more bubbles
// than the kind has feelings.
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
    start,
    every,
    bubbles,
    lines: { start: line("start"), puffing: line("puffing"), fizzle: line("fizzle") },
  };
}

// Every feeling's answer is a command Fae can have: Soothe, Snack, or a
// friend's (spec 8). Run answers nothing.
export function feelingErrors(
  battle: BattleContent,
  party: Record<string, PartyContent>,
): string[] {
  const friends = Object.values(party)
    .flatMap((member) => member.command === null ? [] : [member.command.id]);
  const commands = ["soothe", "snack", ...friends];
  return Object.entries(battle.feelings).flatMap(([id, feeling]) =>
    commands.includes(feeling.answer)
      ? []
      : [`content/battle.json: feelings.${id}.answer ${feeling.answer} isn't Soothe, ` +
        "Snack, or a friend's command"]);
}

// Critter kinds and where they're out (spec 8): every set piece is a kind
// placed once, dens list only the other kinds, a species has one sticker and
// it's in the album, and `after` / `until` name a calmed() fact (a set piece
// or a species).
export function critterErrors(
  areas: Record<string, Area>,
  critters: Record<string, Critter>,
  stickers: StickerCatalogue,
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
  for (const kind of Object.values(critters)) {
    const sticker = species.get(kind.species);
    if (sticker !== undefined && sticker !== kind.sticker.id)
      errors.push(`critter ${kind.id}: species ${kind.species} has two stickers, ` +
        `${sticker} and ${kind.sticker.id}`);
    species.set(kind.species, kind.sticker.id);
    if (!stickers.catalogue.some((entry) => entry.id === kind.sticker.id))
      errors.push(`critter ${kind.id}: sticker ${kind.sticker.id} isn't in the album`);
  }
  for (const entry of stickers.catalogue)
    if (critters[entry.critter]?.sticker.id !== entry.id)
      errors.push(`sticker ${entry.id}: critter ${entry.critter} doesn't carry it`);
  if (stickers.catalogue.length > stickers.slots)
    errors.push(`stickers: ${stickers.catalogue.length} stickers for ${stickers.slots} slots`);
  for (const area of Object.values(areas)) {
    const after = area.recurring?.after;
    if (after !== undefined && !placed.has(after) && !species.has(after))
      errors.push(`${area.id}: recurring.after ${after} is neither a set piece nor a species`);
    const until = area.recurring?.until;
    if (until !== undefined && !placed.has(until) && !species.has(until))
      errors.push(`${area.id}: recurring.until ${until} is neither a set piece nor a species`);
    area.recurring?.dens.forEach((den, index) => {
      for (const kind of den.kinds)
        if (critters[kind] === undefined || placed.has(kind))
          errors.push(`${area.id}: den ${index} lists ${kind}, which isn't a recurring kind`);
      if (den.after !== undefined && !placed.has(den.after) && !species.has(den.after))
        errors.push(`${area.id}: den ${index} after ${den.after} is neither a set piece ` +
          `nor a species`);
    });
    for (const npc of area.npcs) {
      if (npc.visibleWhenCalmed !== undefined && critters[npc.visibleWhenCalmed] === undefined)
        errors.push(`${area.id}: npc ${npc.id} visibleWhenCalmed ${npc.visibleWhenCalmed} ` +
          `isn't a critter kind`);
    }
  }
  return errors;
}

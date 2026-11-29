import { faeSideCheck, field, gradeMap, integerIn, record } from "./parsers";
import { parseBattleRng } from "./battle-rng-parser";
import {
  critterErrors, feelingErrors, isFeelingId, parseCritter, parseRecurring, talkErrors,
} from "./critter-parsers";
import type { BattleContent, FeelingId, SharedCommandId } from "../core";

export { parseBadges } from "./badge-parsers";
export { parseBattleRng };
export { critterErrors, feelingErrors, parseCritter, parseRecurring, talkErrors };
export {
  parseEncoreContent, parseLevels, parsePartyMember, parseStickers,
  parseTreatBaskets, parseTreats, partyErrors, partyJoinErrors,
} from "./progression-parsers";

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

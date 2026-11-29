import { inkVariable } from "../core/ink";
import { STAR_GEM_VARIABLES } from "../core/journal";
import type { State } from "../core/types";
import { COZY_WEATHER_MODES, isCozyWeatherMode, weatherModeLabel } from "../core/weather";
import { getCozyWeatherMode, setCozyWeatherMode } from "../platform/weather-prefs";
import {
  fishCommand, gardenCommand, gemsCommand, KEEPSAKE_VARIABLES, keepsakesCommand, saveCommand,
  TOOL_VARIABLES, toolCommand, treatCommand, type ConsoleContext, type ConsoleOutcome,
  type ToolName,
} from "./console-commands";

export {
  fishCommand, gardenCommand, gemsCommand, KEEPSAKE_VARIABLES, keepsakesCommand, saveCommand,
  TOOL_VARIABLES, toolCommand, treatCommand, type ConsoleContext, type ConsoleOutcome,
  type ToolName,
} from "./console-commands";

// The QA console's commands (Milestone 67, spec 11). Pure functions over the
// real state; the DOM console in qa.ts is a thin shell over them. QA mode
// only, never in a production build.

export type QaMemberSummary = {
  id: string;
  name: string;
  xp: number;
  level: number;
};

export type QaCheatSnapshot = {
  coins: number;
  snacks: number;
  tickets: number;
  members: QaMemberSummary[];
  tools: Record<ToolName, boolean>;
  keepsakesOn: boolean;
  gemsAll: boolean;
  fishAll: boolean;
};

/** Computes the 1-99 level corresponding to `xp` using the level table's thresholds. */
export function levelForThresholds(thresholds: readonly number[], xp: number): number {
  const safe = Math.max(0, Math.floor(xp));
  let level = 1;
  for (let index = 1; index < thresholds.length; index += 1) {
    if ((thresholds[index] ?? Number.MAX_SAFE_INTEGER) > safe) break;
    level = index + 1;
  }
  return Math.min(99, level);
}

/** Returns the XP threshold for a clamped 1-99 level. */
export function thresholdForLevel(thresholds: readonly number[], level: number): number {
  const clamped = Math.max(1, Math.min(99, Math.floor(level)));
  const index = Math.min(thresholds.length - 1, clamped - 1);
  return index >= 0 ? (thresholds[index] ?? 0) : 0;
}

/** Derives the live Cheats-tab values directly from State and ConsoleContext. */
export function readQaCheatSnapshot(
  context: ConsoleContext,
  state: State,
  partyNames: Readonly<Record<string, string>>,
): QaCheatSnapshot {
  const members: QaMemberSummary[] = [
    {
      id: "fae",
      name: "Fae",
      xp: state.xp,
      level: levelForThresholds(context.thresholds, state.xp),
    },
    ...state.party.map((member) => ({
      id: member.id,
      name: partyNames[member.id] ?? member.id,
      xp: member.xp,
      level: levelForThresholds(context.thresholds, member.xp),
    })),
  ];
  const flag = (name: string): boolean => inkVariable(context.story, state.ink, name) === true;
  return {
    coins: state.coins,
    snacks: state.snacks,
    tickets: state.tickets,
    members,
    tools: {
      lantern: flag(TOOL_VARIABLES.lantern),
      lasso: flag(TOOL_VARIABLES.lasso),
      flute: flag(TOOL_VARIABLES.flute),
      map: flag(TOOL_VARIABLES.map),
    },
    keepsakesOn: KEEPSAKE_VARIABLES.every(flag),
    gemsAll: STAR_GEM_VARIABLES.every(flag),
    fishAll:
      context.fishIds.length > 0 &&
      context.fishIds.every((id) => (state.caughtFish?.[id] ?? 0) > 0),
  };
}

// The supplies' caps are the layouts the journal and the battle menu were
// tested at (999 coins beside the ♪ pill, 99 snacks, 999 tickets).
type SupplyName = "coins" | "snacks" | "tickets";
const supplyCaps: Record<SupplyName, number> = { coins: 999, snacks: 99, tickets: 999 };

const CONSOLE_HELP = [
  "help               this list",
  "xp <who> <n>       set XP (who: fae or a party member id)",
  "level <who> <n>    set level 1-99 (XP moves to its threshold)",
  "coins <n>          set coins (0-999)",
  "snacks <n>         set snacks (0-99)",
  "tickets <n>        set tickets (0-999)",
  "treats all|<id>    grant specialty treats",
  "stickers all|<id>  grant stickers",
  "prizes all|<id>    grant prizes",
  "fish all|clear     catch all or clear fish",
  "gems all|clear     collect all or clear Star Gems",
  "lantern on|off     carry the lantern",
  "lasso on|off       carry the lasso",
  "flute on|off       carry the flute",
  "map on|off         carry the map",
  "keepsakes on|off   toggle quest keepsakes",
  "garden ripe        ripen the clubhouse garden for Golden Sunberry harvest",
  "weather [mode]     sky (clear|auto|sunshower|breeze-petals|snow-flurry|twilight-fireflies)",
  "save <name>        keep this state in a QA-only slot",
  "export             show this state as a save file",
  "reset              start a fresh new game (clears stale state & save)",
].join("\n");

function parseCount(token: string | undefined): number | null {
  if (token === undefined || !/^\d+$/.test(token)) return null;
  return Number(token);
}

type XpTarget = { fae: true } | { fae: false; index: number };

function xpTarget(state: State, who: string): XpTarget | null {
  if (who === "fae") return { fae: true };
  const index = state.party.findIndex((member) => member.id === who);
  return index === -1 ? null : { fae: false, index };
}

function unknownMember(state: State, who: string): ConsoleOutcome {
  const known = ["fae", ...state.party.map((member) => member.id)];
  return { kind: "error", message: `Unknown member "${who}". Try ${known.join(", ")}.` };
}

function withXp(state: State, target: XpTarget, xp: number): State {
  const memberId = target.fae ? "fae" : state.party[target.index]?.id;
  const battle =
    state.battle !== null &&
    state.battle.partyVitals !== undefined &&
    memberId !== undefined &&
    memberId in state.battle.partyVitals
      ? (() => {
          const { [memberId]: _cleared, ...remaining } = state.battle.partyVitals;
          const { partyVitals: _old, ...cleanBattle } = state.battle;
          return Object.keys(remaining).length > 0
            ? { ...cleanBattle, partyVitals: remaining }
            : cleanBattle;
        })()
      : state.battle;
  if (target.fae) return { ...state, xp, battle };
  return {
    ...state,
    battle,
    party: state.party.map((member, index) => index === target.index ? { ...member, xp } : member),
  };
}

function xpCommand(context: ConsoleContext, state: State, args: string[]): ConsoleOutcome {
  const [who, raw] = args;
  if (who === undefined || raw === undefined)
    return { kind: "error", message: "Usage: xp <fae|member> <n>." };
  const value = parseCount(raw);
  if (value === null) return { kind: "error", message: `"${raw}" is not a whole number.` };
  const cap = context.thresholds[context.thresholds.length - 1] ?? 0;
  if (value > cap)
    return { kind: "error", message: `XP stops at ${cap}, level 99's threshold.` };
  const target = xpTarget(state, who);
  if (target === null) return unknownMember(state, who);
  return { kind: "applied", state: withXp(state, target, value), message: `${who} xp = ${value}.` };
}

function levelCommand(context: ConsoleContext, state: State, args: string[]): ConsoleOutcome {
  const [who, raw] = args;
  if (who === undefined || raw === undefined)
    return { kind: "error", message: "Usage: level <fae|member> <n>." };
  const value = parseCount(raw);
  if (value === null) return { kind: "error", message: `"${raw}" is not a whole number.` };
  if (value < 1 || value > 99)
    return { kind: "error", message: "Levels run from 1 to 99." };
  const threshold = context.thresholds[value - 1];
  if (threshold === undefined)
    return { kind: "error", message: `levels.json has no threshold for level ${value}.` };
  const target = xpTarget(state, who);
  if (target === null) return unknownMember(state, who);
  return {
    kind: "applied",
    state: withXp(state, target, threshold),
    message: `${who} is level ${value} (xp = ${threshold}).`,
  };
}

function supplyCommand(state: State, args: string[], name: SupplyName): ConsoleOutcome {
  const [raw] = args;
  if (raw === undefined) return { kind: "error", message: `Usage: ${name} <n>.` };
  const value = parseCount(raw);
  if (value === null) return { kind: "error", message: `"${raw}" is not a whole number.` };
  const cap = supplyCaps[name];
  if (value > cap) return { kind: "error", message: `${name} stops at ${cap}.` };
  const next: State = name === "coins" ? { ...state, coins: value }
    : name === "snacks" ? { ...state, snacks: value }
    : { ...state, tickets: value };
  return { kind: "applied", state: next, message: `${name} = ${value}.` };
}

function collectionCommand(
  context: ConsoleContext,
  state: State,
  args: string[],
  kind: "stickers" | "prizes",
): ConsoleOutcome {
  const [id] = args;
  if (id === undefined) return { kind: "error", message: `Usage: ${kind} all|<id>.` };
  const known = kind === "stickers" ? context.stickerIds : context.prizeIds;
  const held = kind === "stickers" ? state.stickers : state.prizes;
  const noun = kind === "stickers" ? "Sticker" : "Prize";
  const home = kind === "stickers" ? "in the album" : "on the shelf";
  if (id === "all") {
    const owned = new Set(held);
    const added = known.filter((entry) => !owned.has(entry));
    if (added.length === 0)
      return { kind: "applied", state, message: `Every ${noun.toLowerCase()} is already ${home}.` };
    const next: State = kind === "stickers"
      ? { ...state, stickers: [...held, ...added] }
      : { ...state, prizes: [...held, ...added] };
    return {
      kind: "applied",
      state: next,
      message: `+${added.length} ${kind}, ${held.length + added.length} of ${known.length}.`,
    };
  }
  if (!known.includes(id))
    return { kind: "error", message: `No ${noun.toLowerCase()} "${id}". Try "${kind} all".` };
  if (held.includes(id))
    return { kind: "applied", state, message: `${noun} "${id}" is already ${home}.` };
  const next: State = kind === "stickers"
    ? { ...state, stickers: [...held, id] }
    : { ...state, prizes: [...held, id] };
  return { kind: "applied", state: next, message: `${noun} "${id}" added.` };
}

function weatherCommand(state: State, args: string[]): ConsoleOutcome {
  const [raw] = args;
  if (raw === undefined) {
    const current = getCozyWeatherMode();
    return {
      kind: "applied", state,
      message: `weather = ${current} (${weatherModeLabel(current)}).`,
    };
  }
  const mode = raw.toLowerCase();
  if (!isCozyWeatherMode(mode)) {
    return {
      kind: "error",
      message: `Unknown weather "${raw}". Try ${COZY_WEATHER_MODES.join(", ")}.`,
    };
  }
  setCozyWeatherMode(mode);
  return {
    kind: "applied", state,
    message: `weather = ${mode} (${weatherModeLabel(mode)}).`,
  };
}

export function runConsoleCommand(
  context: ConsoleContext,
  state: State,
  line: string,
): ConsoleOutcome {
  const tokens = line.trim().split(/\s+/);
  const command = tokens[0] ?? "";
  const args = tokens.slice(1);
  switch (command.toLowerCase()) {
    case "": return { kind: "error", message: "Type help for the command list." };
    case "help": return { kind: "help", message: CONSOLE_HELP };
    case "xp": return xpCommand(context, state, args);
    case "level": return levelCommand(context, state, args);
    case "coins": return supplyCommand(state, args, "coins");
    case "snacks": return supplyCommand(state, args, "snacks");
    case "tickets": return supplyCommand(state, args, "tickets");
    case "treats": return treatCommand(context, state, args);
    case "stickers": return collectionCommand(context, state, args, "stickers");
    case "prizes": return collectionCommand(context, state, args, "prizes");
    case "fish": return fishCommand(context, state, args);
    case "gems": return gemsCommand(context, state, args);
    case "lantern": return toolCommand(context, state, args, "lantern");
    case "lasso": return toolCommand(context, state, args, "lasso");
    case "flute": return toolCommand(context, state, args, "flute");
    case "map": return toolCommand(context, state, args, "map");
    case "keepsakes": return keepsakesCommand(context, state, args);
    case "garden": return gardenCommand(context, state, args);
    case "weather": return weatherCommand(state, args);
    case "save": return saveCommand(args);
    case "export": return { kind: "export" };
    case "reset": return { kind: "reset" };
    default:
      return { kind: "error", message: `Unknown command "${command}". Type help.` };
  }
}

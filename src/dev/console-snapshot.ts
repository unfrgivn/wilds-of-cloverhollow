import { inkVariable } from "../core/ink";
import { STAR_GEM_VARIABLES } from "../core/journal";
import type { State } from "../core/types";
import {
  KEEPSAKE_VARIABLES,
  TOOL_VARIABLES,
  type ConsoleContext,
  type ToolName,
} from "./console-commands";

export type QaMemberSummary = { id: string; name: string; xp: number; level: number };
export type QaCheatSnapshot = {
  coins: number; snacks: number; tickets: number; members: QaMemberSummary[];
  tools: Record<ToolName, boolean>; keepsakesOn: boolean; gemsAll: boolean; fishAll: boolean;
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
  context: ConsoleContext, state: State, partyNames: Readonly<Record<string, string>>,
): QaCheatSnapshot {
  const members: QaMemberSummary[] = [
    { id: "fae", name: "Fae", xp: state.xp,
      level: levelForThresholds(context.thresholds, state.xp) },
    ...state.party.map((member) => ({
      id: member.id, name: partyNames[member.id] ?? member.id, xp: member.xp,
      level: levelForThresholds(context.thresholds, member.xp),
    })),
  ];
  const flag = (name: string): boolean => inkVariable(context.story, state.ink, name) === true;
  return {
    coins: state.coins, snacks: state.snacks, tickets: state.tickets, members,
    tools: {
      lantern: flag(TOOL_VARIABLES.lantern), lasso: flag(TOOL_VARIABLES.lasso),
      flute: flag(TOOL_VARIABLES.flute), map: flag(TOOL_VARIABLES.map),
    },
    keepsakesOn: KEEPSAKE_VARIABLES.every(flag), gemsAll: STAR_GEM_VARIABLES.every(flag),
    fishAll: context.fishIds.length > 0 &&
      context.fishIds.every((id) => (state.caughtFish?.[id] ?? 0) > 0),
  };
}

export const CONSOLE_HELP = [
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

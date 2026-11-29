import { inkVariable, setInkVariables } from "../core/ink";
import { STAR_GEM_VARIABLES } from "../core/journal";
import { addTreat } from "../core/sim";
import type { State } from "../core/types";

// What the commands may touch, taken from the game's own content: the
// compiled story (a variable must be declared in it), every sticker and prize
// id, and the level table's thresholds.
export type ConsoleContext = {
  story: Record<string, unknown>;
  stickerIds: string[];
  prizeIds: string[];
  treatIds: string[];
  fishIds: string[];
  thresholds: number[];
};

export type ConsoleOutcome =
  | { kind: "applied"; state: State; message: string }
  | { kind: "save"; name: string }
  | { kind: "export" }
  | { kind: "reset" }
  | { kind: "help"; message: string }
  | { kind: "error"; message: string };

// The tools Fae carries, and the story variable each sets. A closed set: the
// console refuses any other story variable (spec 11).
export type ToolName = "lantern" | "lasso" | "flute" | "map";
export const TOOL_VARIABLES: Readonly<Record<ToolName, string>> = {
  lantern: "has_lantern",
  lasso: "has_lasso",
  flute: "has_flute",
  map: "has_map",
};

// Closed set of quest keepsake story variables for Clubhouse display QA.
export const KEEPSAKE_VARIABLES: readonly string[] = [
  "cavern_chime_rung", "spice_returned", "gem_reward_all", "sanctuary_reward_14",
  "sue_compass", "jordan_clover", "buster_reward", "milo_loft_visited",
  "rosie_cottage_visited", "summit_aurora_read", "island_shells_solved", "festival_toast_done",
];

function applyStoryUpdates(
  context: ConsoleContext,
  state: State,
  updates: Readonly<Record<string, boolean | number>>,
  message: string,
): ConsoleOutcome {
  for (const variable of Object.keys(updates)) {
    if (inkVariable(context.story, state.ink, variable) === undefined)
      return { kind: "error", message: `${variable} is not a story variable.` };
  }
  const ink = setInkVariables(state.ink, updates);
  return { kind: "applied", state: { ...state, ink }, message };
}

export function toolCommand(
  context: ConsoleContext, state: State, args: string[], tool: ToolName,
): ConsoleOutcome {
  const [raw] = args;
  if (raw === undefined) return { kind: "error", message: `Usage: ${tool} on|off.` };
  const setting = raw.toLowerCase();
  if (setting !== "on" && setting !== "off")
    return { kind: "error", message: `"${raw}" is not on or off.` };
  const variable = TOOL_VARIABLES[tool];
  // A name the story doesn't declare reads as undefined (core/ink): the
  // console refuses anything but the four closed variables.
  if (inkVariable(context.story, state.ink, variable) === undefined)
    return { kind: "error", message: `${variable} is not a story variable.` };
  const on = setting === "on";
  return {
    kind: "applied",
    state: { ...state, ink: setInkVariables(state.ink, { [variable]: on }) },
    message: `${variable} = ${on}.`,
  };
}

export function keepsakesCommand(
  context: ConsoleContext, state: State, args: string[],
): ConsoleOutcome {
  const [raw] = args;
  if (raw === undefined) return { kind: "error", message: "Usage: keepsakes on|off." };
  const setting = raw.toLowerCase();
  if (setting !== "on" && setting !== "off")
    return { kind: "error", message: `"${raw}" is not on or off.` };
  const on = setting === "on";
  const updates = Object.fromEntries(KEEPSAKE_VARIABLES.map((v) => [v, on]));
  return applyStoryUpdates(context, state, updates, `keepsakes = ${on}.`);
}

export function gardenCommand(
  context: ConsoleContext, state: State, args: string[],
): ConsoleOutcome {
  const [raw] = args;
  if (raw?.toLowerCase() !== "ripe") return { kind: "error", message: "Usage: garden ripe." };
  return applyStoryUpdates(
    context,
    state,
    {
      fridge_fixed: true, garden_planted: true, garden_sprouted: true,
      garden_ripe: true, fridge_baskets: 1,
    },
    "Clubhouse garden is ripe with a Golden Sunberry bloom.",
  );
}

export function treatCommand(
  context: ConsoleContext, state: State, args: string[],
): ConsoleOutcome {
  const [id] = args;
  if (id === undefined) return { kind: "error", message: "Usage: treats all|<id>." };
  if (id === "all") {
    let next = state;
    for (const treatId of context.treatIds) next = addTreat(next, treatId, 1);
    return {
      kind: "applied", state: next,
      message: `+1 of all ${context.treatIds.length} treats.`,
    };
  }
  if (!context.treatIds.includes(id))
    return { kind: "error", message: `No treat "${id}". Try "treats all".` };
  const next = addTreat(state, id, 1);
  return { kind: "applied", state: next, message: `${id} = ${next.treats?.[id] ?? 0}.` };
}

export function fishCommand(
  context: ConsoleContext, state: State, args: string[],
): ConsoleOutcome {
  const [raw] = args;
  if (raw === undefined) return { kind: "error", message: "Usage: fish all|clear." };
  const setting = raw.toLowerCase();
  if (setting === "all") {
    const caughtFish: Record<string, number> = {};
    for (const id of context.fishIds) caughtFish[id] = Math.max(1, state.caughtFish?.[id] ?? 0);
    return {
      kind: "applied", state: { ...state, caughtFish },
      message: `Caught all ${context.fishIds.length} fish.`,
    };
  }
  if (setting === "clear") {
    const { caughtFish: _dropped, ...rest } = state;
    return { kind: "applied", state: rest, message: "Cleared caught fish." };
  }
  return { kind: "error", message: `"${raw}" is not all or clear.` };
}

export function gemsCommand(
  context: ConsoleContext, state: State, args: string[],
): ConsoleOutcome {
  const [raw] = args;
  if (raw === undefined) return { kind: "error", message: "Usage: gems all|clear." };
  const setting = raw.toLowerCase();
  if (setting !== "all" && setting !== "clear")
    return { kind: "error", message: `"${raw}" is not all or clear.` };
  const collected = setting === "all";
  const updates = Object.fromEntries(STAR_GEM_VARIABLES.map((v) => [v, collected]));
  const message = collected
    ? `Collected all ${STAR_GEM_VARIABLES.length} Star Gems.` : "Cleared Star Gems.";
  return applyStoryUpdates(context, state, updates, message);
}

export function saveCommand(args: string[]): ConsoleOutcome {
  const [name] = args;
  if (name === undefined || !/^[a-z0-9][a-z0-9-]{0,23}$/.test(name))
    return {
      kind: "error",
      message: "Slot names are lowercase letters, digits, and dashes, 24 at most.",
    };
  return { kind: "save", name };
}

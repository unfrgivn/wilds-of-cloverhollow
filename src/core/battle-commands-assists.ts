import type {
  Battle, BattleView, Critter, FluteAssistKind, Grade, State, TreatTrayItem, World,
} from "./types";
import { inTalkMode } from "./battle-vitals";
import { treatMagicValue } from "./vitals";

export type TextSpeed = "cozy" | "brisk" | "instant";

export type FluteAssistFriends = {
  kind: FluteAssistKind;
  hasPup: boolean;
  hasSquirrel: boolean;
  hasBunny: boolean;
};

export function totalTreatCount(treats: State["treats"]): number {
  if (treats === undefined) return 0;
  let total = 0;
  for (const count of Object.values(treats)) total += count;
  return total;
}

export function talkContent(critter: Critter): NonNullable<Critter["talk"]> {
  if (critter.talk === null) throw new Error(`Critter ${critter.id} has no Talk content`);
  return critter.talk;
}

// A kind with Talk content cannot be soothed by ordinary commands before its
// questions are answered. The final graded answer is the only thing that may
// fill the last point of its meter.
export function calmLimit(critter: Critter): number {
  return critter.talk === null ? critter.calmMax : critter.calmMax - 1;
}

// The numbers and lines a Fae-side check resolves with: a friend's
// command, or Soothe for anything else.
export function critterSideCommand(
  critter: Critter,
  command: string | null,
): { numbers: { calm: number; great: number; good: number }; lines: Record<Grade, string> } {
  if (command !== null) {
    const numbers = critter.commands.friends[command];
    const lines = critter.lines.friends[command];
    if (numbers !== undefined && lines !== undefined) return { numbers, lines };
  }
  return { numbers: critter.commands.soothe, lines: critter.lines.soothe };
}

export function fluteAssistKind(
  hasPup: boolean,
  hasSquirrel: boolean,
  hasBunny: boolean,
): FluteAssistKind | null {
  if (hasPup && hasSquirrel && hasBunny) return "all";
  if (hasPup && hasSquirrel) return "both";
  if (hasPup && hasBunny) return "pupBunny";
  if (hasSquirrel && hasBunny) return "squirrelBunny";
  if (hasPup) return "pup";
  if (hasSquirrel) return "squirrel";
  if (hasBunny) return "bunny";
  return null;
}

export function fluteAssistFriends(world: World, state: State): FluteAssistFriends | null {
  if (world.storyVariable(state.ink, "has_flute") !== true) return null;
  const hasPup = world.storyVariable(state.ink, "pup_friend") === true;
  const hasSquirrel = world.storyVariable(state.ink, "squirrel_friend") === true;
  const hasBunny = world.storyVariable(state.ink, "bunny_friend") === true;
  const kind = fluteAssistKind(hasPup, hasSquirrel, hasBunny);
  if (kind === null) return null;
  return { kind, hasPup, hasSquirrel, hasBunny };
}

export function fluteAssistView(
  world: World,
  state: State,
  battle: Battle,
  critter: Critter,
): BattleView["fluteAssist"] {
  const friends = fluteAssistFriends(world, state);
  if (friends === null) return null;
  const { kind } = friends;
  const label = kind === "pup"
    ? "Pond Pup"
    : kind === "squirrel"
      ? "Acorn Squirrel"
      : kind === "bunny"
        ? "Ribbon Bunny"
        : "Flute Friends";
  const available = battle.fluteUsed !== true && !inTalkMode(battle, critter) &&
    battle.phase === "command";
  return { available, label, kind };
}

export function lassoAssistView(
  world: World,
  state: State,
  battle: Battle,
  critter: Critter,
): BattleView["lassoAssist"] {
  if (world.storyVariable(state.ink, "has_lasso") !== true) return null;
  const available = battle.lassoUsed !== true && !inTalkMode(battle, critter) &&
    (battle.talk ?? null) === null && battle.phase === "command";
  const windUp = battle.windUp !== null && battle.windUp.popped.some((popped) => !popped);
  return { available, windUp };
}

export function treatTrayItems(world: World, state: State, critter: Critter): TreatTrayItem[] {
  const items: TreatTrayItem[] = [];
  if (state.snacks > 0) {
    const snackEnergy = critter.commands.snack.energy;
    const snackLeaf = snackEnergy === 1 ? "leaf" : "leaves";
    items.push({
      id: "snack",
      label: "Plain Snack",
      count: state.snacks,
      favourite: false,
      description: `+${snackEnergy} ${snackLeaf}, ` +
        `+${world.battle.commands.snack.magic} MP, +${critter.commands.snack.calm} calm`,
    });
  }
  const knownSpecies = state.stickers.includes(critter.sticker.id);
  const allTreats = [...world.treats, ...(world.garden?.snacks ?? [])];
  for (const treat of allTreats) {
    const count = state.treats?.[treat.id] ?? 0;
    if (count <= 0) continue;
    const favourite = knownSpecies && treat.favourites.includes(critter.species);
    const calm = favourite ? treat.favouriteCalm : treat.calm;
    const treatLeaf = treat.energy === 1 ? "leaf" : "leaves";
    const revivePrefix = treat.revives === true ? "Revives · " : "";
    items.push({
      id: treat.id,
      label: treat.name,
      count,
      favourite,
      ...(treat.revives === true ? { revives: true } : {}),
      description: `${revivePrefix}+${treat.energy} ${treatLeaf}, ` +
        `+${treatMagicValue(treat)} MP, +${calm} calm`,
    });
  }
  items.push({ id: "back", label: "Back", count: 0, favourite: false, description: "" });
  return items;
}

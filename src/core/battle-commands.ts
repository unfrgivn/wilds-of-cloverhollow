import type {
  Battle,
  BattleView,
  Critter,
  FeelingId,
  FluteAssistKind,
  Grade,
  State,
  TreatTrayItem,
  World,
} from "./types";
import { commandTargetScope } from "./battle-formations";
import { skillsCommandSlot } from "./battle-skills";
import { availableDualCombos } from "./combos";
import { hasEncoreModifier } from "./encore";
import { answers } from "./feelings";
import type { runInk } from "./ink";
import { battleParty } from "./party";
import {
  currentMagic,
  recoverHealAmount,
  recoverMagicCost,
  treatMagicValue,
} from "./vitals";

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

export function addTreat(state: State, id: string, delta = 1): State {
  if (delta <= 0) return state;
  const current = state.treats?.[id] ?? 0;
  const nextCount = Math.min(99, current + delta);
  return { ...state, treats: { ...(state.treats ?? {}), [id]: nextCount } };
}

export function consumeTreat(state: State, id: string): State {
  const current = state.treats?.[id] ?? 0;
  if (current <= 0) return state;
  const remaining: Record<string, number> = {};
  for (const [key, count] of Object.entries(state.treats ?? {})) {
    const updated = key === id ? count - 1 : count;
    if (updated > 0) remaining[key] = updated;
  }
  if (Object.keys(remaining).length === 0) {
    const { treats: _removed, ...rest } = state;
    return rest;
  }
  return { ...state, treats: remaining };
}

export function purchaseTreat(state: State, id: string, price: number): State {
  if (price < 0 || state.coins < price) return state;
  return addTreat({ ...state, coins: state.coins - price }, id, 1);
}

export function recoverMessage(actor: { id: string; name: string }): string {
  if (actor.id === "fae") return "Fae takes a slow, steady breath and catches her energy.";
  if (actor.id === "maddie") return "Maddie curls up for a quick stretch, tail wagging again!";
  if (actor.id === "sue") return "Sue reels in her line and takes a calm breath.";
  if (actor.id === "jordan") return "Jordan gathers his pinecones and shakes out his hands.";
  return `${actor.name} takes a calm breath and regains energy.`;
}

export function breatheMessage(actor: { id: string; name: string }): string {
  return `${actor.name} takes a deep breath and gathers +1 MP.`;
}

export function restTurn(rest: Battle["rest"]): Battle["rest"] {
  return Object.fromEntries(
    Object.entries(rest).flatMap(([id, turns]) => (turns > 1 ? [[id, turns - 1]] : [])),
  );
}

export function battleMessage(
  battle: Battle,
  text: string,
  phase: Battle["phase"],
): Battle {
  return { ...battle, phase, message: text, revealed: 0, phaseTicks: 0 };
}

export function inTalkMode(battle: Battle, critter: Critter): boolean {
  return battle.talkMode === true ||
    (battle.talk !== undefined && battle.talk !== null) ||
    (critter.talk !== null && battle.calm >= critter.talk.talkAt);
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
    items.push({
      id: treat.id,
      label: treat.name,
      count,
      favourite,
      description: `+${treat.energy} ${treatLeaf}, ` +
        `+${treatMagicValue(treat)} MP, +${calm} calm`,
    });
  }
  items.push({ id: "back", label: "Back", count: 0, favourite: false, description: "" });
  return items;
}

export function battleTurnRoster(
  world: World,
  state: State,
): { id: string; name: string }[] {
  return [
    { id: "fae", name: "Fae" },
    ...battleParty(world, state.party).map((member) => ({
      id: member.id,
      name: world.party[member.id]?.name ?? member.id,
    })),
  ];
}

export function activeBattleActor(
  world: World,
  state: State,
): { id: string; name: string; index: number } {
  const roster = battleTurnRoster(world, state);
  const fae = roster[0] ?? { id: "fae", name: "Fae" };
  const battle = state.battle;
  if (battle === null) return { ...fae, index: 0 };
  const critter = world.critters[battle.critterId];
  if (critter !== undefined && inTalkMode(battle, critter)) {
    return { ...fae, index: 0 };
  }
  const raw = battle.actorIndex ?? 0;
  const index = ((raw % roster.length) + roster.length) % roster.length;
  const actor = roster[index] ?? fae;
  return { ...actor, index };
}

// Per-member battle commands (spec 8): outside Talk mode, only the active
// actor's signature action (Soothe for Fae; Cast, Juggle, or Play for a party
// member) plus Recover, Snack, and Run (when `critter.canRun`).
export function battleCommands(
  world: World,
  state: State,
): BattleView["commands"] {
  const battle = state.battle;
  if (battle === null) return [];
  const critter = world.critters[battle.critterId];
  if (critter === undefined) return [];
  const talkMode = battle.talkMode === true ||
    (critter.talk !== null && battle.calm >= critter.talk.talkAt);
  if (talkMode && critter.talk !== null)
    return [{
      id: "talk", label: critter.talk.label, detail: null, disabled: false, feeling: null,
    }];
  // What the critter feels, on the command that answers it (its badge):
  // this turn's feeling, or each of a wind-up's bubbles not yet popped.
  const going = battle.windUp;
  const showing = going === null
    ? [battle.feelings[0] ?? null]
    : going.feelings.filter((_, index) => going.popped[index] !== true);
  const feeling = (id: string): FeelingId | null =>
    showing.find((item) => answers(world, item, id)) ?? null;
  const actor = activeBattleActor(world, state);
  const memberCommand = actor.id === "fae" ? null : (world.party[actor.id]?.command ?? null);
  const primary = memberCommand === null
    ? {
        id: "soothe",
        label: world.battle.commands.soothe.label,
        detail: null,
        disabled: false,
        feeling: feeling("soothe"),
        targetScope: commandTargetScope("soothe"),
      }
    : (() => {
        const rest = battle.rest[memberCommand.id] ?? 0;
        return {
          id: memberCommand.id,
          label: memberCommand.label,
          detail: rest > 0 ? memberCommand.resting : null,
          disabled: rest > 0,
          feeling: feeling(memberCommand.id),
          targetScope: commandTargetScope(memberCommand.id),
        };
      })();
  const totalSnacks = state.snacks + totalTreatCount(state.treats);
  const pureHeart = hasEncoreModifier(battle, "pure-heart");
  const canRun = critter.canRun || battle.encore !== undefined;
  const dualCombos = availableDualCombos(world, state, battle, actor.id).map((combo) => ({
    id: combo.id,
    label: combo.label,
    detail: `★${combo.cost}`,
    disabled: false,
    feeling: null,
    combo: true,
    comboCost: combo.cost,
    comboEmblem: combo.emblem,
    targetScope: combo.targetScope,
  }));
  const runCommands: BattleView["commands"] = canRun
    ? [{
        id: "run",
        label: world.battle.commands.run.label,
        detail: battle.encore !== undefined ? "Exit dream" : null,
        disabled: false,
        feeling: null,
        targetScope: "single",
      }]
    : [];
  const skillCommands = skillsCommandSlot(world, state, battle, critter, actor.id);
  const recover = world.battle.commands.recover;
  const mp = currentMagic(world, state);
  const mpCost = recoverMagicCost(world);
  const recoverSlot: BattleView["commands"][number] = mp >= mpCost
    ? {
        id: "recover",
        label: recover.label,
        detail: `+${recoverHealAmount(world, state)} · ${mpCost} MP`,
        disabled: false,
        feeling: null,
        targetScope: "single",
      }
    : {
        id: "recover",
        label: "Breathe",
        detail: "+1 MP",
        disabled: false,
        feeling: null,
        targetScope: "single",
      };
  return [
    primary,
    recoverSlot,
    {
      id: "snack",
      label: world.battle.commands.snack.label,
      detail: pureHeart
        ? "Pure Heart"
        : world.battle.commands.snack.snackDetail.replace("N", String(totalSnacks)),
      disabled: pureHeart || totalSnacks === 0,
      feeling: pureHeart ? null : feeling("snack"),
      targetScope: "single",
    },
    ...runCommands,
    ...skillCommands,
    ...dualCombos,
  ];
}

export function nextCommand(
  selected: number,
  delta: number,
  commands: BattleView["commands"],
): number {
  let result = selected;
  for (let count = 0; count < commands.length; count += 1) {
    result = (result + delta + commands.length) % commands.length;
    if (!commands[result]?.disabled) return result;
  }
  return selected;
}

export function talkLine(
  result: ReturnType<typeof runInk>,
  previous: NonNullable<Battle["talk"]> | null,
): NonNullable<Battle["talk"]> {
  const line = result.line;
  return {
    knot: previous?.knot ?? "",
    turn: previous?.turn ?? 0,
    speaker: line?.speaker ?? null,
    text: line?.text ?? "",
    revealed: 0,
    choices: result.choices,
    selected: 0,
    ended: result.ended,
    grade: null,
  };
}

export function taggedGrade(result: ReturnType<typeof runInk>): Grade | null {
  const tag = result.line?.tags.find((item) => /^grade:\s*(great|good|miss)\s*$/.test(item.trim()));
  const grade = tag?.trim().slice("grade:".length).trim();
  return grade === "great" || grade === "good" || grade === "miss" ? grade : null;
}

export function revealCharacters(
  world: Pick<World, "tunables">,
  textSpeed: TextSpeed | undefined,
  revealed: number,
  total: number,
): number {
  if (textSpeed === "instant") return total;
  if (textSpeed === "brisk") {
    return Math.min(total, revealed + world.tunables.interact.revealPerTick * 2.5);
  }
  return Math.min(total, revealed + world.tunables.interact.revealPerTick);
}

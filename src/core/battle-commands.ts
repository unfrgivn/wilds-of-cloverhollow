import type { Battle, BattleView, FeelingId, Grade, State, World } from "./types";
import { totalTreatCount, type TextSpeed } from "./battle-commands-assists";
import { commandTargetScope } from "./battle-formations";
import { skillsCommandSlot } from "./battle-skills";
import { activeBattleActor, battleMemberVitals } from "./battle-vitals";
import { availableDualCombos } from "./combos";
import { hasEncoreModifier } from "./encore";
import { answers } from "./feelings";
import type { runInk } from "./ink";
import { recoverHealAmountForMember, recoverMagicCost } from "./vitals";

export * from "./battle-commands-assists";
export {
  activeBattleActor, battleTurnRoster, breatheMessage, inTalkMode, recoverMessage,
} from "./battle-vitals";
export { addTreat, battleMessage, consumeTreat, purchaseTreat,
  restTurn } from "./battle-items-inventory";

// Per-member battle commands (spec 8): outside Talk mode, only the active
// actor's signature action (Soothe for Fae; Cast, Juggle, or Play for a party
// member) plus Recover, Snack, and Run (when `critter.canRun`).
export function battleCommands(world: World, state: State): BattleView["commands"] {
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
  const actorVitals = battleMemberVitals(world, state, battle, actor.id);
  const mp = actorVitals.magic;
  const mpCost = recoverMagicCost(world);
  const healAmount = recoverHealAmountForMember(world, state, actor.id);
  const recoverSlot: BattleView["commands"][number] = mp >= mpCost
    ? {
        id: "recover",
        label: recover.label,
        detail: `+${healAmount} · ${mpCost} MP`,
        disabled: false,
        feeling: null,
        targetScope: "single",
      }
    : {
        id: "recover",
        label: "Breathe",
        detail: "+1 MP · +2 EN",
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

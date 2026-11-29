import type { Battle, BattleView } from "../core";
import type { AtlasImage } from "./atlas";
import type { PortraitExpression } from "./portraits";

export type BattlePortraitMood =
  | "cozy"
  | "eager"
  | "cheering"
  | "flustered"
  | "radiant"
  | "startled";

/**
 * Maps a live battle party mood onto its canonical 5-expression watercolor
 * bust expression (`portraits.json`).
 */
export function battleMoodToExpression(mood: BattlePortraitMood): PortraitExpression {
  switch (mood) {
    case "cozy":
      return "neutral";
    case "eager":
      return "determined";
    case "cheering":
    case "radiant":
      return "happy";
    case "flustered":
      return "worried";
    case "startled":
      return "surprised";
  }
}

export type BattlePortraitItem = {
  id: string;
  name: string;
  mood: BattlePortraitMood;
  active: boolean;
  image: AtlasImage | null;
};

function memberName(id: string): string {
  if (id === "fae") return "Fae";
  if (id.length === 0) return "";
  return `${id.charAt(0).toUpperCase()}${id.slice(1)}`;
}

function actorForCommand(
  commandId: string | null,
  fighters: readonly string[],
  partyCommands: Readonly<Record<string, string | null>>,
): string | null {
  if (commandId === null) return null;
  if (commandId === "soothe" || commandId === "snack" || commandId === "talk") return "fae";
  for (const id of fighters) {
    if (partyCommands[id] === commandId) return id;
  }
  return null;
}

/**
 * Pure emotion evaluator for battle party medallions (spec 8.1): computes the
 * fighting party strip (`Fae` plus active battle friends, excluding flute
 * friends) and assigns each member an expressive mood from the current battle
 * state.
 */
export function evaluateBattlePortraits(input: {
  battle: Battle;
  view: BattleView | null;
  partyIds: readonly string[];
  partyCommands: Readonly<Record<string, string | null>>;
  energy: number;
  resolveImage: (id: string, expression?: PortraitExpression) => AtlasImage | null;
}): BattlePortraitItem[] {
  const { battle, view, partyIds, partyCommands, energy, resolveImage } = input;
  const fighters: string[] = [];
  for (const id of partyIds) {
    if (id === "fae") continue;
    if ((partyCommands[id] ?? null) === null) continue;
    if (!fighters.includes(id)) fighters.push(id);
  }
  const members = ["fae", ...fighters];
  const fallbackActorId =
    members[((battle.actorIndex ?? 0) % members.length + members.length) % members.length] ?? "fae";

  let selectedActorId: string | null = null;
  if (battle.phase === "command") {
    selectedActorId = view?.activeActor?.id ?? fallbackActorId;
  } else if (battle.phase === "check" || battle.phase === "result") {
    if (view?.activeSkill !== null && view?.activeSkill !== undefined) {
      selectedActorId = view.activeSkill.actorId;
    } else if (battle.command === "recover" || battle.command === "snack") {
      selectedActorId = view?.activeActor?.id ?? fallbackActorId;
    } else {
      selectedActorId =
        actorForCommand(battle.command, fighters, partyCommands) ??
        view?.activeActor?.id ??
        null;
    }
  }

  const vitalsById = new Map((view?.partyVitals ?? []).map((member) => [member.id, member]));
  const isVictory = battle.phase === "soothed" || battle.phase === "reward";
  const togetherActive =
    battle.command === "together" &&
    (battle.phase === "check" || battle.phase === "result");
  const isEnemyAmbush = battle.phase === "intro" && battle.ambush === "enemy";
  const isRadiant = view?.sparkle?.ready === true || togetherActive;
  const isCheering =
    isVictory ||
    (battle.phase === "intro" && battle.ambush === "player") ||
    (battle.phase === "result" && battle.lastGrade === "great") ||
    (battle.phase === "burstResult" && battle.lastGrade === "great");
  const isBurstHit =
    battle.phase === "burstResult" &&
    battle.lastGrade !== "great" &&
    battle.lastGrade !== null;

  return members.map((id) => {
    const memberVitals = vitalsById.get(id);
    const memberResting = memberVitals?.resting === true;
    const memberLowLife = memberVitals !== undefined ? memberVitals.life <= 1 : energy <= 1;
    const active = togetherActive || id === selectedActorId;
    let mood: BattlePortraitMood;
    if (memberResting && !isVictory) {
      mood = "flustered";
    } else if (isEnemyAmbush) {
      mood = "startled";
    } else if (isRadiant) {
      mood = "radiant";
    } else if (isCheering) {
      mood = "cheering";
    } else if (isBurstHit || (memberLowLife && !isVictory)) {
      mood = "flustered";
    } else if (
      id === selectedActorId &&
      (battle.phase === "command" || battle.phase === "check")
    ) {
      mood = "eager";
    } else {
      mood = "cozy";
    }
    return {
      id,
      name: memberName(id),
      mood,
      active,
      image: resolveImage(id, battleMoodToExpression(mood)),
    };
  });
}

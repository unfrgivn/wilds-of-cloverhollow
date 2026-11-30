import type { BattleFoeView, BattleView, State, World } from "./types";
import { equippedBadgeIds } from "./badges";
import {
  activeBattleActor, battleCommands, fluteAssistView, inTalkMode, lassoAssistView, treatTrayItems,
} from "./battle-commands";
import { activeTargetIndex, battleFoes } from "./battle-formations";
import {
  activeSkillViewForBattle, skillCheckHint, skillTrayViewForBattle,
} from "./battle-skills";
import {
  allyTargetItems, battlePartyVitalsView, defaultAllyTargetIndex,
} from "./battle-vitals";
import { bossPhase2View, resolveEnemyIntent } from "./boss-ai";
import { checkHint, viewCheck } from "./checks";
import { dualComboById, isDualComboCommand } from "./combos";
import { battleParty } from "./party";
import { isSkillCommand, skillById } from "./skills";
import { activeBattleStatuses } from "./statuses";
import { currentMagic, maxLife, maxMagic } from "./vitals";

export {
  activeBattleActor, addTreat, battleCommands, battleMessage, battleTurnRoster, breatheMessage,
  calmLimit, consumeTreat, critterSideCommand, fluteAssistFriends, fluteAssistKind,
  fluteAssistView, inTalkMode, lassoAssistView, nextCommand, purchaseTreat, recoverMessage,
  restTurn, revealCharacters, taggedGrade, talkContent, talkLine, totalTreatCount, treatTrayItems,
  type FluteAssistFriends, type TextSpeed,
} from "./battle-commands";
export {
  answerFeeling, applyCritterCommandStatuses, battleCalmXp, nextSparkle, resolveBurstDefense,
  resolveCritterCheck, resolveEncoreSparkle, togetherCalm, widenBattleCheck,
} from "./battle-outcomes";
export { allyTargetItems, defaultAllyTargetIndex };

export function battleView(world: World, state: State): BattleView | null {
  const battle = state.battle;
  if (battle === null) return null;
  const critter = world.critters[battle.critterId];
  if (critter === undefined) return null;
  const check = battle.check;
  const skillSpec = isSkillCommand(battle.command) ? skillById(world, battle.command) : null;
  // The friend acting in a Fae-side check (null for Soothe, Together!, and bursts).
  const acting =
    check?.side === "critter"
      ? skillSpec !== null
        ? battleParty(world, state.party).findIndex((member) => member.id === skillSpec.actorId)
        : battleParty(world, state.party).findIndex(
            (member) => world.party[member.id]?.command?.id === battle.command,
          )
      : -1;
  const actor = acting >= 0 ? acting : null;
  const checkView = check === null ? null : viewCheck(check, actor);
  const comboSpec = isDualComboCommand(battle.command) ? dualComboById(battle.command) : null;
  const hint = check === null
    ? null
    : battle.command === "together" && check.kind === "chain"
      ? (check.tick < (check.spec.arrivals[0] ?? 0) ? world.battle.together.hint : null)
      : comboSpec !== null && check.kind === "chain"
        ? (check.tick < (check.spec.arrivals[0] ?? 0) ? comboSpec.hint : null)
        : comboSpec !== null && check.kind === "ring"
          ? (check.tick < 18 ? comboSpec.hint : null)
          : skillSpec !== null && skillSpec.role === "offense"
            ? skillCheckHint(check, skillSpec, world.battle.hints)
            : checkHint(check, world.battle.hints);
  // The bubble shows in the menu, and over the result (with its heart, if
  // the choice answered it); never over a check, which needs the room. A
  // wind-up's bubbles take its place.
  const [now = null, coming = null, after = null] = battle.feelings;
  const shown = battle.phase === "command" || battle.phase === "result";
  const going = battle.windUp;
  const windUp = going !== null && shown
    ? {
        bubbles: going.feelings.map((id, index) => ({
          id,
          label: world.battle.feelings[id].label,
          popped: going.popped[index] === true,
        })),
      }
    : null;
  const feelings = going === null && battle.feelings.length > 0 && shown
    ? {
        now: now === null ? null : { id: now, label: world.battle.feelings[now].label },
        next: coming,
        later: battle.lanternPeek ? after : null,
        answered: battle.answered,
      }
    : null;
  const talkActive = inTalkMode(battle, critter);
  const sparkleCount = battle.sparkle ?? 0;
  const sparkleMax = world.battle.together.chargeMax;
  const sparkle = battleParty(world, state.party).length < 2 || talkActive
    ? null
    : {
        count: sparkleCount,
        max: sparkleMax,
        ready: sparkleCount >= sparkleMax && battle.phase === "command",
      };
  const trayItems =
    battle.phase === "command" && battle.treatMenu === true && battle.allyTarget === undefined
      ? treatTrayItems(world, state, critter)
      : null;
  const treatTray = trayItems === null
    ? null
    : {
        items: trayItems,
        selected: Math.max(0, Math.min(trayItems.length - 1, battle.treatSelected ?? 0)),
      };
  const skillTray = skillTrayViewForBattle(world, state, battle, critter);
  const activeSkill = activeSkillViewForBattle(skillSpec);
  const allyTargetTray = battle.phase === "command" && battle.allyTarget !== undefined
    ? allyTargetItems(world, state, battle, critter) : null;
  const turnActor = activeBattleActor(world, state);
  const partyVitals = battlePartyVitalsView(world, state, battle, turnActor.id);
  const activeVitals = partyVitals.find((entry) => entry.id === turnActor.id) ?? partyVitals[0];
  const foes = battleFoes(world, battle);
  const targetIndex = activeTargetIndex(battle, foes);
  const foeViews: BattleFoeView[] = foes.map((foe, index) => {
    const entry = world.critters[foe.critterId] ?? critter;
    const foeNow = foe.feelings[0] ?? null;
    const foeFeeling = foe.windUp === null && foeNow !== null && shown
      ? { id: foeNow, label: world.battle.feelings[foeNow].label } : null;
    const foeWindUp = foe.windUp !== null && shown
      ? {
          bubbles: foe.windUp.feelings.map((id, bubbleIndex) => ({
            id, label: world.battle.feelings[id].label,
            popped: foe.windUp?.popped[bubbleIndex] === true,
          })),
        }
      : null;
    return {
      index, critterId: entry.id, name: entry.name, calm: foe.calm, calmMax: foe.calmMax,
      soothed: foe.soothed, targeted: index === targetIndex, battleHeight: entry.battleHeight,
      auraCentre: entry.auraCentre, bodyCentre: entry.bodyCentre, feeling: foeFeeling,
      windUp: foeWindUp, intent: resolveEnemyIntent(world, battle, entry, foe, index, foes.length),
    };
  });
  const intent = foeViews[targetIndex]?.intent ?? null;
  const phase2TalkActive = battle.talkMode === true ||
    (battle.talk !== undefined && battle.talk !== null) ||
    (talkActive && battle.phase !== "burst" && battle.phase !== "check" &&
      battle.phase !== "burstResult");
  const bossPhase2 = bossPhase2View(battle, critter, phase2TalkActive);
  return {
    critterId: critter.id, critterName: critter.name, battleHeight: critter.battleHeight,
    auraCentre: critter.auraCentre, bodyCentre: critter.bodyCentre, phase: battle.phase,
    activeActor: { id: turnActor.id, name: turnActor.name }, message: battle.message,
    revealed: battle.revealed, commands: battleCommands(world, state), selected: battle.selected,
    energy: activeVitals?.life ?? battle.energy,
    energyMax: activeVitals?.lifeMax ?? maxLife(world, state),
    magic: activeVitals?.magic ?? currentMagic(world, state),
    magicMax: activeVitals?.magicMax ?? maxMagic(world, state),
    calm: battle.calm, calmMax: critter.calmMax, check: checkView, hint, feelings, windUp,
    puff: going === null ? 0 : going.feelings.length - going.left + 1,
    lastGrade: battle.lastGrade, rewardSticker: battle.rewardSticker, talk: battle.talk ?? null,
    sparkle, fluteAssist: fluteAssistView(world, state, battle, critter),
    burstSoften: battle.burstSoften ?? 0,
    lassoAssist: lassoAssistView(world, state, battle, critter),
    lassoSteady: battle.lassoSteady === true, treatTray, skillTray, activeSkill, partyVitals,
    allyTargetTray,
    ...(battle.encore === undefined
      ? {} : { encore: { bossId: battle.encore.bossId, modifiers: battle.encore.modifiers } }),
    foes: foeViews, targetIndex, formationId: battle.formationId ?? null, intent, bossPhase2,
    firstStrike: battle.firstStrike ?? null, ambush: battle.ambush ?? null,
    statuses: activeBattleStatuses(battle.statuses),
    activeBadges: equippedBadgeIds(world, state),
    burstTargetId: battle.turn === 0 ? "fae" : turnActor.id,
  };
}

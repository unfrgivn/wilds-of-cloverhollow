import {
  attackGradeOdds, burstDefenseOdds, type Critter, type State, type World,
} from "../core";
import { adaptHintForInputMode } from "./battle-checks-helpers";
import {
  checkMechanicLabel, formatPeekOddsNote, formatPeekStatusNote,
  type BattlePeekData, type BattlePeekOptions,
} from "./battle-peek-format";

export {
  checkMechanicLabel, formatPeekOddsNote, formatPeekStatusNote, stepMultiFoeTargetIndex,
  type BattlePeekData, type BattlePeekOptions, type BattlePeekStatus, type CheckKind,
} from "./battle-peek-format";

function peekTip(critter: Critter): string {
  if (critter.talk !== null) {
    return "Calm partway to unlock Talk, then listen closely to their words.";
  }
  const kind = critter.burst.check.kind;
  if (kind === "peekaboo") {
    return "Sneaky bursts: Tangled or Steady Star lifts your dodge!";
  }
  if (kind === "echo") {
    return "Soft chime bursts: toss a Favourite Treat or call Flute!";
  }
  if (critter.windUp !== null) {
    return "Pop every wind-up bubble with matching moves or Coach Ash's lasso.";
  }
  switch (kind) {
    case "trace":
      return "Wild bursts: stack Distracted & Treats to raise dodge!";
    case "lean":
      return "Breezy bursts: call Flute Friends or Tangled to soften!";
    case "catch":
      return "Lively flurries: Tangled or Distracted lifts dodge odds!";
    case "chain":
      return "Match feelings & press confirm for big Calm + Great odds!";
    case "charge":
      return "Use Favourite Treats & Dual Combos for Together! stars.";
    case "ring":
      return "Wear Steady Star or Lucky Clover for higher Great odds.";
    case "which-one":
      return "Tricky bursts: Distracted & Sleepy keep calm-downs cozy.";
    case "whack":
      return "Fast bursts: keep Snacks handy & save Together! sparkle.";
    case "spin-snag":
      return "Rowdy bursts: wear Lucky Clover & fire Together! stars.";
  }
}

/**
 * Pure tactical Field Guide snapshot for the active battle foe (spec 8.1).
 * Never spoils undiscovered favourite treats or feelings before calming/lantern.
 */
export function battlePeekData(
  world: World,
  state: State,
  options?: BattlePeekOptions,
): BattlePeekData | null {
  if (state.battle === null) return null;
  const foes = state.battle.foes;
  let activeCritterId = state.battle.critterId;
  let formationPager: { index: number; total: number } | null = null;
  if (foes !== undefined && foes.length > 0) {
    const chosenIndex = state.battle.targetIndex ?? 0;
    const chosen = foes[chosenIndex];
    const resolvedIndex =
      chosen !== undefined && !chosen.soothed
        ? chosenIndex
        : foes.findIndex((foe) => !foe.soothed);
    const targeted = resolvedIndex >= 0 ? foes[resolvedIndex] : chosen;
    if (targeted !== undefined) activeCritterId = targeted.critterId;
    if (foes.length > 1) {
      let activeCount = 0;
      let activePos = 0;
      for (let index = 0; index < foes.length; index += 1) {
        const foe = foes[index];
        if (foe === undefined || foe.soothed) continue;
        if (index === resolvedIndex) activePos = activeCount;
        activeCount += 1;
      }
      if (activeCount >= 2) {
        formationPager = { index: activePos + 1, total: activeCount };
      }
    }
  }
  const critter = world.critters[activeCritterId];
  if (critter === undefined) return null;

  const area = world.areas[state.area];
  const land = area?.land !== undefined
    ? world.lands.find((entry) => entry.id === area.land)
    : undefined;
  const landName = land?.name ?? area?.name ?? "Cloverhollow";

  const speciesCalms = state.calms[critter.species] ?? 0;
  const calmedCount = speciesCalms > 0
    ? speciesCalms
    : (state.stickers.includes(critter.sticker.id) ? 1 : 0);

  let familiarity: BattlePeekData["familiarity"];
  let familiarityLabel: string;
  if (calmedCount >= world.battle.oldFriends.calms) {
    familiarity = "old-friend";
    familiarityLabel = "Old Friend ★";
  } else if (calmedCount >= 1) {
    familiarity = "befriended";
    familiarityLabel = "Befriended ✓";
  } else {
    familiarity = "first-meeting";
    familiarityLabel = "New Friend";
  }

  const favouriteTreats = calmedCount >= 1
    ? world.treats
        .filter((treat) => treat.favourites.includes(critter.species))
        .map((treat) => treat.name)
    : [];

  const hasLantern = world.storyVariable(state.ink, "has_lantern") === true;
  const knownFeelings = calmedCount >= 1 || hasLantern
    ? critter.feelings.map((id) => world.battle.feelings[id].label)
    : null;

  const intentLabel = options?.intentLabel ?? null;
  const intentDetail = options?.intentDetail ?? null;
  const intentNote =
    intentLabel !== null && intentLabel !== ""
      ? intentDetail !== null && intentDetail !== ""
        ? `${intentLabel} — ${intentDetail}`
        : intentLabel
      : null;

  const phase2Title = options?.phase2Title ?? null;
  const phase2Rhythm = options?.phase2Rhythm ?? null;
  const phase2Note =
    phase2Title !== null && phase2Title !== ""
      ? phase2Rhythm !== null && phase2Rhythm !== ""
        ? `Phase 2 · ${phase2Title} (${phase2Rhythm})`
        : `Phase 2 · ${phase2Title}`
      : null;

  const statusNote = formatPeekStatusNote(options?.critterStatuses);
  const gentleTiming = options?.gentleTiming === true;
  const atk = attackGradeOdds(world, state, state.battle, gentleTiming);
  const def = burstDefenseOdds(world, state, state.battle, critter, gentleTiming);
  const oddsNote = formatPeekOddsNote(atk, def);

  return {
    critterId: critter.id, name: critter.name, level: critter.level, landName, familiarity,
    familiarityLabel, calmedCount, checkLabel: checkMechanicLabel(critter.burst.check.kind),
    favouriteTreats, knownFeelings,
    tip: adaptHintForInputMode(peekTip(critter), options?.inputMode ?? "keyboard"),
    intentNote, statusNote, oddsNote, weatherNote: options?.weatherNote ?? null,
    pinsNote: options?.pinsNote ?? null, blessingsNote: options?.blessingsNote ?? null,
    encoreNote: options?.encoreNote ?? null, phase2Note, formationPager,
  };
}

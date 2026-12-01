import {
  BATTLE_STATUS_ORDER, isBossPhase2, isDualComboCommand, isMiniBossId,
  type Battle, type CheckState, type SoundCue, type State, type World,
} from "../core";
import type { HapticKind } from "../platform/haptics";

const CELEBRATE_HAPTIC_CUES: ReadonlySet<SoundCue> = new Set<SoundCue>([
  "battle-together", "prize-won", "fish-catch", "level-up", "sticker", "skee-hundred", "taco-order",
]);

const MEDIUM_HAPTIC_CUES: ReadonlySet<SoundCue> = new Set<SoundCue>([
  "comet-bump", "lasso-twirl", "cook-ding", "taco-oops", "battle-faint",
]);

const LIGHT_HAPTIC_CUES: ReadonlySet<SoundCue> = new Set<SoundCue>([
  "battle-recover", "claw-grab", "mole-boop", "taco-top", "fish-bite", "skee-score",
  "comet-star", "flute", "lantern-on", "coin", "item",
]);

const CUTSCENE_CELEBRATE_CUES: ReadonlySet<SoundCue> = new Set<SoundCue>([
  "chime-blue", "sticker", "prize-won",
]);

function recordChanged(
  previous: Readonly<Record<string, string>> | undefined,
  next: Readonly<Record<string, string>> | undefined,
): boolean {
  if (previous === next) return false;
  const prevKeys = previous === undefined ? [] : Object.keys(previous);
  const nextKeys = next === undefined ? [] : Object.keys(next);
  if (prevKeys.length !== nextKeys.length) return true;
  for (const key of nextKeys) {
    if (previous?.[key] !== next?.[key]) return true;
  }
  return false;
}

function countWhackHits(check: CheckState | null | undefined): number {
  if (check?.kind !== "whack") return 0;
  let count = 0;
  for (const result of check.results) {
    if (result === "hit") count += 1;
  }
  return count;
}

type BossFoeSnapshot = { critterId: string; calm: number; calmMax: number };

function foeInBossPhase2(
  foe: BossFoeSnapshot,
  phase: Battle["phase"],
  talkMode: boolean,
): boolean {
  return (
    isMiniBossId(foe.critterId) && !talkMode &&
    foe.calm >= Math.ceil(foe.calmMax * 0.5) && foe.calm < foe.calmMax &&
    phase !== "soothed" && phase !== "reward" && phase !== "rest" && phase !== "run"
  );
}

export function enteredBossPhase2(
  previous: Battle | null,
  next: Battle | null,
  world?: Pick<World, "critters">,
): boolean {
  if (previous === null || next === null) return false;
  if (previous.foes !== undefined && next.foes !== undefined) {
    return next.foes.some((foe, index) => {
      const prevFoe = previous.foes?.[index];
      if (prevFoe === undefined || prevFoe.critterId !== foe.critterId) return false;
      return (
        !foeInBossPhase2(prevFoe, previous.phase, previous.talkMode === true) &&
        foeInBossPhase2(foe, next.phase, next.talkMode === true)
      );
    });
  }
  if (previous.critterId !== next.critterId || world === undefined) return false;
  const critter = world.critters[next.critterId];
  if (critter === undefined) return false;
  return (
    !isBossPhase2(critter, previous.calm, previous.phase, previous.talkMode === true) &&
    isBossPhase2(critter, next.calm, next.phase, next.talkMode === true)
  );
}

/** Counts active Cozy Battle Status kinds on a battle (0 outside battle or when empty). */
export function countBattleStatuses(battle: State["battle"]): number {
  const statuses = battle?.statuses;
  if (statuses === undefined) return 0;
  let count = 0;
  for (const id of BATTLE_STATUS_ORDER) {
    const turns = statuses[id];
    if (turns !== undefined && Number.isFinite(turns) && Math.floor(turns) > 0) count += 1;
  }
  return count;
}

/** True when the player switched the active target foe in a multi-foe battle command phase. */
export function didSwitchBattleTarget(
  previous: Pick<State, "battle">,
  next: Pick<State, "battle">,
): boolean {
  const prevBattle = previous.battle;
  const nextBattle = next.battle;
  if (prevBattle === null || nextBattle === null) return false;
  if (prevBattle.phase !== "command" || nextBattle.phase !== "command") return false;
  if ((nextBattle.foes?.length ?? 0) <= 1) return false;
  const prevIndex = prevBattle.targetIndex ?? 0;
  const nextIndex = nextBattle.targetIndex ?? 0;
  if (prevIndex === nextIndex) return false;
  return prevBattle.foes?.[prevIndex]?.soothed === nextBattle.foes?.[prevIndex]?.soothed;
}

/** Projects Meadow Park, Bay, and Pass playground activity transitions to a tactile haptic. */
export function playgroundHaptic(
  previous: Pick<State, "playground">,
  next: Pick<State, "playground">,
): HapticKind | null {
  const prevAct = previous.playground?.active;
  const nextAct = next.playground?.active;
  if (
    nextAct?.kind === "sandbox" &&
    nextAct.awarded &&
    !(prevAct?.kind === "sandbox" && prevAct.awarded)
  ) {
    return "celebrate";
  }
  if (nextAct !== undefined && prevAct === undefined) return "light";
  if (nextAct?.kind === "swing" && prevAct?.kind === "swing" && nextAct.pumps > prevAct.pumps) {
    return "light";
  }
  return null;
}

export type HapticTickState = Pick<State, "battle"> &
  Partial<Pick<State, "area" | "puzzleArea" | "encore" | "cutscene" | "playground">>;

/** Projects a simulation tick's transitions and sound cues to a tactile haptic kind. */
export function hapticForTick(
  previous: HapticTickState,
  next: HapticTickState,
  cues: readonly SoundCue[],
  options?: { goldenCooked?: boolean; world?: Pick<World, "critters"> },
): HapticKind | null {
  const sameArea =
    previous.area === undefined || next.area === undefined || previous.area === next.area;
  const prevSolved = previous.puzzleArea?.lastSolved;
  const nextSolved = next.puzzleArea?.lastSolved;
  const puzzleSolvedNow =
    sameArea &&
    nextSolved !== undefined &&
    (prevSolved === undefined ||
      prevSolved.id !== nextSolved.id ||
      prevSolved.tick !== nextSolved.tick);
  const encoreTrophyEarned =
    (next.encore?.trophies.length ?? 0) > (previous.encore?.trophies.length ?? 0);
  const soothedNow = previous.battle?.phase !== "soothed" && next.battle?.phase === "soothed";
  const enteredBattle = previous.battle === null ? next.battle : null;
  const firstStrikeStarted = enteredBattle?.firstStrike !== undefined;
  const ambushPlayerStarted = enteredBattle?.ambush === "player";
  const ambushEnemyStarted = enteredBattle?.ambush === "enemy";
  const dualComboStarted =
    isDualComboCommand(next.battle?.command) &&
    (previous.battle?.command !== next.battle?.command ||
      (previous.battle?.phase !== "check" &&
        next.battle?.phase === "check" &&
        next.battle.check?.side === "critter"));
  const bossPhase2Started = enteredBossPhase2(previous.battle, next.battle, options?.world);
  const nextCutscene = next.cutscene;
  const prevCutsceneTick =
    previous.cutscene?.id === nextCutscene?.id ? (previous.cutscene?.tick ?? -1) : -1;
  const cutsceneSfxStep =
    nextCutscene !== undefined &&
    nextCutscene.tick > prevCutsceneTick &&
    nextCutscene.tickSfx.length > 0;
  const cutsceneCelebrate =
    cutsceneSfxStep && nextCutscene.tickSfx.some((cue) => CUTSCENE_CELEBRATE_CUES.has(cue));
  const pgHaptic = sameArea ? playgroundHaptic(previous, next) : null;
  if (
    options?.goldenCooked === true || soothedNow || firstStrikeStarted || ambushPlayerStarted ||
    dualComboStarted || bossPhase2Started || puzzleSolvedNow || encoreTrophyEarned ||
    pgHaptic === "celebrate" || cues.some((cue) => CELEBRATE_HAPTIC_CUES.has(cue)) ||
    cutsceneCelebrate
  ) {
    return "celebrate";
  }
  if (
    ambushEnemyStarted ||
    (cues.includes("battle-hit") && next.battle?.lastGrade === "great") ||
    cues.some((cue) => MEDIUM_HAPTIC_CUES.has(cue))
  ) {
    return "medium";
  }
  const mirrorRotated =
    sameArea &&
    next.puzzleArea?.mirrors !== undefined &&
    recordChanged(previous.puzzleArea?.mirrors, next.puzzleArea.mirrors);
  const plateChanged =
    sameArea && recordChanged(previous.puzzleArea?.heldPlates, next.puzzleArea?.heldPlates);
  const lassoFired =
    sameArea &&
    next.puzzleArea?.lasso !== undefined &&
    next.puzzleArea.lasso.tick === 0 &&
    (previous.puzzleArea?.lasso === undefined || previous.puzzleArea.lasso.tick !== 0);
  const prevChime = previous.puzzleArea?.recentChime;
  const nextChime = next.puzzleArea?.recentChime;
  const fluteChimed =
    sameArea &&
    nextChime !== undefined &&
    (prevChime === undefined ||
      prevChime.note !== nextChime.note ||
      prevChime.tick !== nextChime.tick);
  const whackHit = countWhackHits(next.battle?.check) > countWhackHits(previous.battle?.check);
  const spinSnagTurn =
    next.battle?.check?.kind === "spin-snag" &&
    previous.battle?.check?.kind === "spin-snag" &&
    next.battle.check.turns > previous.battle.check.turns;
  const targetSwitched = didSwitchBattleTarget(previous, next);
  const statusApplied =
    previous.battle !== null &&
    next.battle !== null &&
    countBattleStatuses(next.battle) > countBattleStatuses(previous.battle);
  if (
    mirrorRotated || plateChanged || lassoFired || fluteChimed || whackHit || spinSnagTurn ||
    targetSwitched || statusApplied || pgHaptic === "light" ||
    cues.some((cue) => LIGHT_HAPTIC_CUES.has(cue)) || cutsceneSfxStep
  ) {
    return "light";
  }
  return null;
}

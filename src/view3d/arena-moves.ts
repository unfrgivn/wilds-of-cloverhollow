import { friendRecharge, songStars } from "../core/arena-costs";
import type { CharacterSkill, SkillAnswersCommand, SkillVfxStyle } from "../core/skills";
import type { ArenaEffect } from "../scene/story-arena.js";

/** What every friend's move and every star song does, read off the authored skills. */
export type MoveStyle = SkillVfxStyle | "play" | "cast" | "juggle";
export type Move = {
  id: string; label: string; vfx: MoveStyle; answers: string | null;
  recharge: number; level: number; area: boolean; effect: ArenaEffect;
};
export type Song = {
  id: string; label: string; line: string; cost: number; vfx: SkillVfxStyle | "chorus";
  answers: SkillAnswersCommand | null; effect: ArenaEffect;
};

const BASE_RECHARGE = 7;
/** Friends calm with a little less than Fae's songs: she is still the one in the fight. */
const FRIEND_CALM = 6;
const BASE_CALM_SHARE = 0.28;
const SONG_CALM = 10;
/** A status that lasts a turn in the core lasts about this long in the arena. */
const SECONDS_PER_TURN = 4;

function riders(skill: CharacterSkill): ArenaEffect {
  const effect: ArenaEffect = {};
  if (skill.burstSoften !== undefined) effect.soften = skill.burstSoften;
  if (skill.role === "support") {
    if (skill.healEnergy !== undefined) effect.heal = skill.healEnergy;
    if (skill.sparkleGain !== undefined) effect.sparkle = skill.sparkleGain;
    const party = skill.partyStatus;
    if (party?.id === "bubbled") effect.bubble = party.turns >= 3 ? 2 : 1;
    if (party?.id === "giddy") effect.giddy = party.turns * SECONDS_PER_TURN;
    return effect;
  }
  // There is no timing test here, so a skill's best status always lands.
  const status = skill.status;
  if (status?.id === "sleepy") effect.sleepy = status.turns * SECONDS_PER_TURN;
  if (status?.id === "distracted") effect.distracted = 1;
  if (status?.id === "tangled") effect.tangled = 1;
  if (skill.popBubbles !== undefined) effect.pop = skill.popBubbles;
  if (skill.sparkleOnGreat !== undefined) effect.sparkle = skill.sparkleOnGreat;
  return effect;
}

export function friendMove(skill: CharacterSkill): Move {
  const calm = skill.role === "offense"
    ? Math.round(FRIEND_CALM * skill.powerScale) : Math.round((skill.calmBase ?? 0) * 0.4);
  return {
    id: skill.id, label: skill.label, vfx: skill.vfxStyle, level: skill.unlockLevel,
    answers: skill.role === "offense" ? skill.answersCommand ?? null : null,
    recharge: skill.role === "support" && skill.clearOwnRest === true
      ? 6 : friendRecharge(skill),
    area: skill.targetScope !== "single",
    effect: { ...riders(skill), ...(calm > 0 ? { calm } : {}) },
  };
}

/** Play, Cast and Juggle: always known, and as strong as the critter's own numbers say. */
export function baseMove(
  command: { id: string; label: string }, authoredCalm: number,
): Move {
  const vfx = command.id === "cast" || command.id === "juggle" ? command.id : "play";
  return {
    id: command.id, label: command.label, vfx, answers: command.id, level: 0, area: false,
    recharge: BASE_RECHARGE, effect: { calm: Math.round(authoredCalm * BASE_CALM_SHARE) },
  };
}

/** A few words on what an effect does, for the menu. */
export function effectLine(effect: ArenaEffect): string {
  const calm = effect.calm ?? 0;
  const parts = [
    calm >= 20 ? "huge calm" : calm >= 10 ? "big calm" : calm > 0 ? "calm" : "",
    effect.heal ? `+${effect.heal} heart` : "",
    effect.bubble ? "bubble" : "",
    effect.sleepy ? "slow rings" : "",
    effect.distracted ? "rings miss" : "",
    effect.tangled ? "skips rings" : "",
    effect.soften ? "small rings" : "",
    effect.pop ? "pops a ring" : "",
    effect.giddy ? "faster songs" : "",
  ].filter((part) => part !== "");
  return parts.slice(0, 2).join(" · ");
}

export function starChorus(calm: number, comfort: number): Song {
  const effect: ArenaEffect = { calm, heal: comfort };
  return { id: "star-chorus", label: "Star Chorus", line: effectLine(effect), cost: 1,
    vfx: "chorus", answers: "soothe", effect };
}

export function faeSong(skill: CharacterSkill): Song {
  const cost = songStars(skill);
  const calm = skill.role === "offense" ? Math.round(SONG_CALM * skill.powerScale * cost) : 4;
  const effect: ArenaEffect = { ...riders(skill), calm };
  return {
    id: skill.id, label: skill.label, line: effectLine(effect), cost, vfx: skill.vfxStyle,
    answers: skill.role === "offense" ? skill.answersCommand ?? null : null, effect,
  };
}

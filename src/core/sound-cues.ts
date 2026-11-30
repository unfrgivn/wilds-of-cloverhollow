import type { Surface } from "./surfaces";
import type { CheckState, Direction, State, World } from "./types";

export type StingerCue =
  | "stinger-dawn"
  | "stinger-hood"
  | "stinger-party-join"
  | "stinger-seal-open"
  | "stinger-milo-reveal";

export const STINGER_CUES: readonly StingerCue[] = [
  "stinger-dawn",
  "stinger-hood",
  "stinger-party-join",
  "stinger-seal-open",
  "stinger-milo-reveal",
];

export function isStingerCue(value: string): value is StingerCue {
  return STINGER_CUES.some((cue) => cue === value);
}

export type SoundCue =
  | "dialogue-open" | "dialogue-advance" | "dialogue-blip" | "dialogue-close"
  | "choice-move" | "choice-select" | "journal-open" | "journal-close"
  | `footstep-${Surface}`
  | "door" | "area-arrive" | "coin" | "item" | "sticker"
  | "lantern-on" | "lantern-off" | "battle-start" | "battle-command"
  | "battle-together" | "battle-hit" | "battle-great" | "battle-miss" | "battle-recover"
  | "battle-win" | "battle-run"
  | "battle-rest" | "battle-faint" | "battle-beat"
  | "level-up"
  | "claw-move" | "claw-drop" | "claw-grab" | "claw-miss" | "prize-won"
  | "skee-aim" | "skee-roll" | "skee-score" | "skee-hundred" | "tickets-won"
  | "mole-pop" | "mole-boop" | "mole-whiff"
  | "comet-move" | "comet-star" | "comet-bump"
  | "cook-start" | "cook-frozen" | "cook-ding"
  | "fish-cast" | "fish-nibble" | "fish-bite" | "fish-reel" | "fish-catch"
  | "taco-top" | "taco-oops" | "taco-order"
  | "chime-red" | "chime-yellow" | "chime-green" | "chime-blue" | "flute"
  | "flute-red" | "flute-yellow" | "flute-green" | "flute-blue"
  | "lasso-twirl"
  | StingerCue;

export type StorySound = "chime-red" | "chime-yellow" | "chime-green" | "chime-blue" | "flute"
  | "flute-red" | "flute-yellow" | "flute-green" | "flute-blue";

export const storySounds: readonly StorySound[] = [
  "chime-red", "chime-yellow", "chime-green", "chime-blue", "flute",
  "flute-red", "flute-yellow", "flute-green", "flute-blue",
];

export function isStorySound(value: string): value is StorySound {
  return storySounds.some((sound) => sound === value);
}

const allSoundCues: Readonly<Record<SoundCue, true>> = {
  "dialogue-open": true, "dialogue-advance": true, "dialogue-blip": true, "dialogue-close": true,
  "choice-move": true, "choice-select": true, "journal-open": true, "journal-close": true,
  "footstep-grass": true, "footstep-sand": true, "footstep-wood": true, "footstep-snow": true,
  "footstep-stone": true, "footstep-tile": true, "footstep-carpet": true,
  door: true, "area-arrive": true, coin: true, item: true, sticker: true,
  "lantern-on": true, "lantern-off": true, "battle-start": true, "battle-command": true,
  "battle-together": true, "battle-hit": true, "battle-great": true, "battle-miss": true,
  "battle-recover": true, "battle-win": true,
  "battle-run": true, "battle-rest": true, "battle-faint": true, "battle-beat": true,
  "level-up": true,
  "claw-move": true, "claw-drop": true, "claw-grab": true, "claw-miss": true, "prize-won": true,
  "skee-aim": true, "skee-roll": true, "skee-score": true, "skee-hundred": true,
  "tickets-won": true,
  "mole-pop": true, "mole-boop": true, "mole-whiff": true,
  "comet-move": true, "comet-star": true, "comet-bump": true,
  "cook-start": true, "cook-frozen": true, "cook-ding": true,
  "fish-cast": true, "fish-nibble": true, "fish-bite": true, "fish-reel": true, "fish-catch": true,
  "taco-top": true, "taco-oops": true, "taco-order": true,
  "chime-red": true, "chime-yellow": true, "chime-green": true, "chime-blue": true, flute: true,
  "flute-red": true, "flute-yellow": true, "flute-green": true, "flute-blue": true,
  "lasso-twirl": true,
  "stinger-dawn": true, "stinger-hood": true, "stinger-party-join": true,
  "stinger-seal-open": true, "stinger-milo-reveal": true,
};

export function isSoundCue(value: string): value is SoundCue {
  return Object.hasOwn(allSoundCues, value);
}

export const echoChimes: readonly SoundCue[] = [
  "chime-red", "chime-yellow", "chime-green", "chime-blue",
];

export function pushUnique(cues: SoundCue[], cue: SoundCue): void {
  if (!cues.includes(cue)) cues.push(cue);
}

export function readStoryFlag(
  world: Partial<Pick<World, "storyVariable">>,
  ink: string,
  name: string,
): unknown {
  if (world.storyVariable === undefined || ink.length === 0) return undefined;
  try {
    return world.storyVariable(ink, name);
  } catch {
    return undefined;
  }
}

export function inkFlagOpened(
  world: Partial<Pick<World, "storyVariable">>,
  previousInk: string,
  nextInk: string,
  name: string,
): boolean {
  return (
    previousInk !== nextInk &&
    readStoryFlag(world, previousInk, name) === false &&
    readStoryFlag(world, nextInk, name) === true
  );
}

export function fluteChimeCue(note: Direction): SoundCue {
  if (note === "up") return "flute-red";
  if (note === "right") return "flute-yellow";
  if (note === "down") return "flute-green";
  return "flute-blue";
}

export function recordDiffers(
  before: Record<string, string> | undefined,
  after: Record<string, string> | undefined,
): boolean {
  if (before === after) return false;
  const a = before ?? {};
  const b = after ?? {};
  const keysA = Object.keys(a);
  const keysB = Object.keys(b);
  if (keysA.length !== keysB.length) return true;
  return keysA.some((key) => a[key] !== b[key]);
}

export function pushableReset(
  before: Record<string, unknown> | undefined,
  after: Record<string, unknown> | undefined,
): boolean {
  if (before === undefined) return false;
  return Object.keys(before).some((key) => after?.[key] === undefined);
}

export function treatCount(treats: State["treats"]): number {
  if (treats === undefined) return 0;
  let total = 0;
  for (const count of Object.values(treats)) total += count;
  return total;
}

// How many beats, toys, puffs, peeks, whack hits, or lasso turns a check has
// cleared so far; other checks none.
export function hits(check: CheckState | null): number {
  if (check?.kind === "peekaboo") return check.peeksCleared;
  if (check?.kind === "spin-snag") return check.turns;
  return check?.kind === "chain" || check?.kind === "catch" ||
    check?.kind === "lean" || check?.kind === "trace" || check?.kind === "whack"
    ? check.results.filter((result) => result === "hit").length
    : 0;
}

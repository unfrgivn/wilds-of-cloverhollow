import type { ArenaEvent, ArenaRules } from "../scene/story-arena.js";
import {
  levelForXp, maxMemberVitals, statsForCommand,
  type Critter, type SoundCue, type State, type World,
} from "../core";

const TELEGRAPH = 1;
const GENTLE_TELEGRAPH = 1.4;
const MERCY = 1;

/** Turns the critter's authored stats into arena rules, so content still decides the fight. */
export function arenaRules(
  world: World, state: State, critter: Critter, gentle: boolean,
): ArenaRules {
  const soothe = (level: number): number => statsForCommand(world.levels, "soothe", level).power;
  const level = levelForXp(world.levels, state.xp);
  const boss = critter.windUp != null;
  return {
    goal: critter.calmMax * soothe(1) / soothe(level),
    hearts: maxMemberVitals(world, state, "fae").lifeMax,
    volley: critter.burst.check.kind,
    gap: boss ? 1.5 : 1.7,
    telegraph: gentle ? GENTLE_TELEGRAPH : TELEGRAPH,
    secondWind: boss, mercy: MERCY, comfort: 1,
  };
}

const NOTES = ["chime-red", "chime-yellow", "chime-green", "chime-blue"] as const;

/** Every hit, dodge and warning in the arena, in the sounds the game already ships. */
export function arenaCue(event: ArenaEvent): SoundCue | null {
  switch (event.type) {
    case "impact": return NOTES[(event.color ?? 0) % NOTES.length] ?? null;
    case "special-start": return "battle-command";
    case "special-hit": return "battle-great";
    case "pulse-start": return "comet-move";
    case "pulse-dodge": return "mole-whiff";
    case "pulse-hit": return "battle-miss";
    case "second-wind": return "battle-start";
    case "denied": return "choice-move";
    default: return null;
  }
}

/** What the fizzer is about to do, in words a player can act on. */
export function arenaWarning(volley: string, touch: boolean): string {
  const jump = touch ? "Jump" : "Space";
  switch (volley) {
    case "chain": return "Rings chase you! Keep moving.";
    case "catch": return "Two throws! Stop short, or turn back.";
    case "lean": return "Both sides! Stay put, then step away.";
    case "trace": return "A trail of paint! Step sideways.";
    case "spin-snag": return "It spins! Step in close or back away.";
    default: return `Step out of the ring, or ${jump} to jump it.`;
  }
}

/** The rest screen's advice after a lost fight. */
export function arenaTip(critter: Critter | undefined, touch: boolean): string {
  const pattern = arenaWarning(critter?.burst.check.kind ?? "single", touch);
  const song = touch ? "Special" : "K";
  return `${pattern} A full star lets ${song} sing a big chorus, and wins back a heart.`;
}

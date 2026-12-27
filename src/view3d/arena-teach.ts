import type { ArenaView } from "../scene/story-arena.js";
import type { Hand } from "./arena-bridge";
import { pickSnack } from "./arena-deck";

/** The hint line teaches one new thing at a time, the first time it can be used. */
export type Lesson = "friend" | "snack" | "song" | "feeling" | "flute" | "lasso" | "together";
export type Teaching = { lesson: Lesson; line: string };
export type Lessons = {
  /** The line to show now, if there is something new to learn, and what it is about. */
  next: (hand: Hand, fight: ArenaView, touch: boolean, seconds: number) => Teaching | null;
  /** Fae has done it, so it needs no more telling. */
  learned: (lesson: Lesson) => void;
};

/** A lesson that has had this long on screen makes way for the next. */
const SHOWN_FOR = 10;

export function createLessons(): Lessons {
  const known = new Set<Lesson>();
  let current: Lesson | null = null; let since = 0;
  return {
    learned: (lesson) => { known.add(lesson); },
    next: ({ kit, deck, snacks }, fight, touch, seconds) => {
      const lines: [Lesson, boolean, () => string][] = [
        ["together", kit.together !== null && fight.sparkle >= 3,
          () => `Three sparkles! ${touch ? "Special" : "K"}: everyone sings Together!`],
        ["friend", deck.friends[0]?.wait === 0, () => {
          const friend = kit.friends[0];
          const move = friend?.moves.find((item) => item.id === deck.friends[0]?.offer);
          return `${touch ? "Tap the card" : "Press 1"}: ${friend?.name} runs in to ` +
            `${move?.label ?? "help"}.`;
        }],
        ["snack", pickSnack(snacks, deck.snack) !== null && fight.hearts < fight.heartsMax,
          () => `${touch ? "Tap the snack" : "Press 4"} to win back hearts.`],
        ["song", kit.songs.length > 1,
          () => `${touch ? "Tap the song" : "L"} to pick a new star song.`],
        ["feeling", deck.feeling !== null,
          () => "A glowing card suits how it feels. Try it!"],
        ["flute", kit.flute !== null,
          () => `${touch ? "Tap the flute" : "F"}: flute friends help.`],
        ["lasso", kit.lasso !== null && deck.friends.every((friend) => friend.wait > 0),
          () => `${touch ? "Tap the lasso" : "R"}: it pops a ring.`],
      ];
      const found = lines.find(([lesson, usable]) => usable && !known.has(lesson));
      if (found === undefined) { current = null; return null; }
      const [lesson, , line] = found;
      if (lesson !== current) { current = lesson; since = seconds; }
      if (seconds - since > SHOWN_FOR) known.add(lesson);
      return { lesson, line: line() };
    },
  };
}

import {
  creditEntries, critterFieldNote, inkFacts, runInk,
  type BattleTalk, type CreditEntry, type State, type World,
} from "../core";
import type { AtlasImage } from "../ui/atlas";
import { battleTalkDialogueView } from "../ui/battle";
import type { JournalView } from "../ui/journal";
import type { DialogueView } from "../ui/sticker";
import type { TitleView } from "../ui/title";

export {
  buildGalleryBattleCheck,
  buildGalleryBattleHudView,
  buildGalleryCommandMenuView,
  buildGalleryFeelingBubble,
  buildGalleryWindUpBubbles,
} from "./ui-gallery-arcade";

export const GALLERY_DEFAULT_DIALOGUE: DialogueView = {
  speaker: "Maddie", text: "The fountain is singing today!", revealed: 32,
  choices: [], selected: -1, canAdvance: true,
};

export const GALLERY_DIALOGUE_VIEWS: Readonly<Record<string, DialogueView>> = {
  short: GALLERY_DEFAULT_DIALOGUE,
  long: {
    speaker: "Fae",
    text:
      "The town feels different. Maybe we should ask around and " +
      "find out what happened before the sun goes down.",
    revealed: 109, choices: [], selected: -1, canAdvance: true,
  },
  "long-max": {
    speaker: "Fae",
    text: "Painted windows whisper clues about gentle magic in Cloverhollow today.",
    revealed: 71, choices: [], selected: -1, canAdvance: true,
  },
  revealing: {
    speaker: "Sue", text: "I saw a curious sparkle by the old notice board.",
    revealed: 18, choices: [], selected: -1, canAdvance: false,
  },
  "speaker-board": {
    speaker: "NOTICE BOARD", text: "A hand-painted note flutters in the breeze.",
    revealed: 100, choices: [], selected: -1, canAdvance: true,
  },
  "two-choices": {
    speaker: "Fae", text: "What should we do first?", revealed: 100,
    choices: [{ text: "Investigate the window" }, { text: "Go to school" }],
    selected: 0, canAdvance: false,
  },
  "three-choices": {
    speaker: "Maddie", text: "Which sticker should we take?", revealed: 100,
    choices: [{ text: "A bright leaf" }, { text: "A tiny moon" }, { text: "A friendly star" }],
    selected: 1, canAdvance: false,
  },
  "five-choices": {
    speaker: "Fae", text: "Which bar first?", revealed: 100,
    choices: [
      { text: "Red" }, { text: "Yellow" }, { text: "Green" }, { text: "Blue" }, { text: "Stop" },
    ],
    selected: 0, canAdvance: false,
  },
  "touch-overlap": {
    speaker: "Fae", text: "The controls stay clear while we talk.", revealed: 100,
    choices: [{ text: "Okay!" }], selected: 0, canAdvance: false,
  },
  prompt: { speaker: null, text: "", revealed: 0, choices: [], selected: -1, canAdvance: false },
};

const TALK_QUESTION: BattleTalk = {
  knot: "kid_talk_2", turn: 1, speaker: "Hooded Kid", text: "Nobody ever notices me anyway...",
  revealed: 100, selected: 1, ended: false, grade: null,
  choices: [
    "I notice you! The paper planes, the star doodles...",
    "Everybody noticed the scribbles.",
    "Maybe nobody likes purple?",
  ],
};

const TALK_REPLY: BattleTalk = {
  knot: "kid_talk_2", turn: 1, speaker: "Hooded Kid", text: "You... you saw those?",
  revealed: 9, choices: [], selected: 0, ended: false, grade: "great",
};

const STICKER_IDS: readonly string[] = [
  "frog", "star", "leaf", "moon", "gem", "shell", "rainbow", "acorn", "kite", "bell", "cloud",
];

export function buildGalleryCreditsEntries(
  state: string, world: World, creditsBase: State,
): CreditEntry[] {
  const joinedInk = (ink: string, knot: string): string => {
    let result = runInk(
      world.story, ink, { type: "start", knot }, inkFacts(world, { ...creditsBase, ink }),
    );
    for (let index = 0; index < 20; index += 1) {
      if (result.choices.length > 0) {
        return runInk(
          world.story, result.ink, { type: "choose", index: 0 },
          inkFacts(world, { ...creditsBase, ink: result.ink }),
        ).ink;
      }
      if (result.ended) return result.ink;
      result = runInk(
        world.story, result.ink, { type: "next" },
        inkFacts(world, { ...creditsBase, ink: result.ink }),
      );
    }
    throw new Error(`Could not complete gallery knot ${knot}`);
  };
  const joinedState: State = state === "credits"
    ? {
        ...creditsBase,
        ink: ["sue", "jordan", "pup_calm.befriend", "squirrel_calm.befriend", "bunny_calm.befriend"]
          .reduce(joinedInk, creditsBase.ink),
      }
    : creditsBase;
  const creditsGameState: State = {
    ...joinedState,
    finale: "credits",
    stickers: state === "credits-short"
      ? ["fountain-frog"]
      : world.stickers.catalogue.map((sticker) => sticker.id),
  };
  return creditEntries(world, creditsGameState);
}

export function buildGalleryTitleView(state: string, titleState: boolean): TitleView {
  return {
    visible: titleState,
    mode: state === "title-confirm" ? "confirm" : state === "title-fresh" ? "fresh" : "continue",
    selected: state === "title-confirm"
      ? "confirm-no"
      : state === "title-fresh" ? "new-game" : "continue",
    continueDetail: "Town plaza · 1 sticker",
  };
}

export function buildGalleryJournalView(options: {
  state: string;
  journalState: boolean;
  world: World;
  creditsBase: State;
  frogAtlasSrc: string;
  galleryPrizeArt: (frame: string) => AtlasImage | null;
}): JournalView {
  const { state, journalState, world, creditsBase, frogAtlasSrc, galleryPrizeArt } = options;
  const notes = state === "journal-empty"
    ? []
    : state === "journal-notes"
      ? [
          "The fountain hummed at sunset.",
          "Ask Maddie about the sparkle.",
          "The notice board has a new note.",
          "Follow the painted path north.",
          "Keep Oliver's birthday sticker safe.",
        ]
      : Array.from({ length: 14 }, (_, index) => `A fresh clue, number ${index + 1}.`);
  const frogFieldNote = critterFieldNote(
    world,
    { ...creditsBase, stickers: ["fountain-frog"], calms: { frog: 1 } },
    "fountain-frog",
  );
  const stickers = STICKER_IDS.map((id) => ({
    id,
    name: id === "frog" ? "Fountain Frog" : id,
    owned: id === "frog" && state !== "journal-empty",
    image: id === "frog"
      ? { src: frogAtlasSrc, frame: { x: 0, y: 512, w: 512, h: 512 }, atlas: { w: 1536, h: 1024 } }
      : null,
    fieldNote: id === "frog" && state !== "journal-empty" ? frogFieldNote : null,
  }));
  return {
    visible: journalState, notes, stickers,
    lands: [
      { id: "cloverhollow", name: "Cloverhollow", busStop: true, x: 1224, y: 1327 },
      { id: "bay", name: "Bubblegum Bay", busStop: true, x: 1992, y: 828 },
      { id: "pass", name: "Pinecone Pass", busStop: true, x: 1110, y: 204 },
      { id: "trail", name: "Cliffside Trail", busStop: false, x: 1812, y: 420 },
      { id: "forest", name: "The Forest", busStop: false, x: 240, y: 420 },
      { id: "enchanted", name: "???", busStop: false, x: 1156, y: 720 },
    ],
    currentLand: "cloverhollow",
    landProgress: {
      cloverhollow: { owned: 1, total: 9 }, bay: { owned: 0, total: 4 },
      pass: { owned: 0, total: 3 }, trail: { owned: 0, total: 3 },
      forest: { owned: 0, total: 2 }, enchanted: { owned: 0, total: 1 },
    },
    busRoutes: [
      { from: "cloverhollow", to: "bay", open: true },
      { from: "cloverhollow", to: "pass", open: false },
      { from: "bay", to: "pass", open: false },
    ],
    stickersOwned: state === "journal-empty" ? 0 : 1,
    stickersTotal: world.stickers.catalogue.length,
    prizesOwned: state === "journal-empty" ? 0 : 2,
    prizesTotal: world.arcade.prizes.length,
    coins: 8, tickets: state === "journal-empty" ? 0 : 23, snacks: 2,
    muted: false, level: 1, musicMuted: false, musicLevel: 0.75, ambienceMuted: false,
    nowPlaying: "Cloverhollow Town", gentleTiming: false, keyHints: false,
    textSpeed: "cozy", reducedMotion: false, hasLantern: true, hasFlute: true,
    members: [
      {
        id: "fae", name: "Fae", level: 5, xp: 360, startXp: 340, nextXp: 464,
        stats: { power: 28, magic: 2, life: 6, guard: 0 }, friend: false,
      },
      {
        id: "maddie", name: "Maddie", level: 5, xp: 360, startXp: 340, nextXp: 464,
        stats: { power: 33, magic: 2, life: 6, guard: 0 }, friend: true,
      },
    ],
    prizes: world.arcade.prizes.map((prize) => {
      const owned = state !== "journal-empty" &&
        (prize.id === "frog-plush" || prize.id === "pup-plush");
      return { id: prize.id, name: prize.name, owned,
        image: owned ? galleryPrizeArt(prize.frame) : null };
    }),
  };
}

export function galleryBattleTalk(state: string): BattleTalk | null {
  return state === "battle-talk" ? TALK_QUESTION
    : state === "battle-talk-reply" ? TALK_REPLY : null;
}

export function galleryBattleDialogue(state: string, talk: BattleTalk | null): DialogueView {
  if (state === "battle-windup") {
    return {
      speaker: null,
      text: "The gull puffs up bigger and bigger! It's feeling everything at once!",
      revealed: 100, choices: [], selected: -1, canAdvance: false,
    };
  }
  if (talk !== null) return battleTalkDialogueView(talk);
  return {
    speaker: null,
    text: state === "battle-reward" ? "+8 coins, +40 XP!"
      : state === "battle-level-up" ? "Fae reached level 5! Power +2, Magic +1, Life +1."
        : "What should Fae do?",
    revealed: 100, choices: [], selected: -1, canAdvance: false,
  };
}

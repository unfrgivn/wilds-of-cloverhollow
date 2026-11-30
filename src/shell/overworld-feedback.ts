import {
  targetInteractable, targetPlaygroundProp, targetPuzzleAction, type State, type World,
} from "../core";
import { evaluateKeepsakeBlessings, type KeepsakeBlessingSummary } from "../core/blessings";
import { heartToHeartSummary, type HeartToHeartSummary } from "../core/heart-to-hearts";
import { journalStarGems, type StarGemEntry } from "../core/journal-progress";
import { evaluateMeritRibbons, newlyEarnedRibbons, type MeritRibbonSummary } from "../core/ribbons";
import { evaluatePartySkillBook, type PartySkillBookSummary } from "../core/skills";
import type { CompanionAudioEffect } from "../platform/audio";
import { findPettableCompanion, findRestSpot, type RestSpot } from "../render/companions";
import { BOSS_CHEST_SPECS } from "../render/boss-chest-math";
import {
  findNearbySanctuaryCritter, findPebbleSkipSpot, type PebbleSkipSpot,
} from "../render/micro-delights";
import { createBlessingToast, newlyAwakenedBlessings } from "../ui/blessing-toast";
import { createGemToast, newlyFoundStarGems, type GemToastProgress } from "../ui/gem-toast";
import { createHeartToast, newlyCompletedHearts } from "../ui/heart-toast";
import { createNpcChatter, type NpcChatterView } from "../ui/npc-chatter";
import {
  createPartyToast, newlyJoinedPartyMembers, type PartyToastMemberSpec,
} from "../ui/party-toast";
import { createRibbonToast } from "../ui/ribbon-toast";
import {
  createSkillToast, newlyLearnedSkillToasts, type SkillToastEntry, type SkillToastProgress,
} from "../ui/skill-toast";

export {
  captureAreaPostcard, createAreaBannerTracker, deliverAreaPostcard, resolveAreaBannerContext,
  type AreaBannerTracker,
} from "./overworld-postcards";

/** Selects the cozy pet sound effect matching a party companion id. */
export function petEffectForCompanion(id: string): CompanionAudioEffect {
  if (id === "pond-pup") return "pet-pup";
  if (id === "acorn-squirrel") return "pet-squirrel";
  if (id === "ribbon-bunny") return "pet-bunny";
  return "pet-cat";
}

/** True when a free-overworld confirm edge should inspect resting or companion petting. */
export function isOverworldConfirm(
  confirmEdge: boolean,
  dismissedLevelUp: boolean,
  previous: State,
  next: State,
): boolean {
  return (
    confirmEdge && !dismissedLevelUp && previous.area === next.area &&
    previous.dialogue === null && previous.battle === null && previous.arcade === null &&
    !previous.journalOpen && previous.transition === null && previous.finale === null &&
    previous.cutscene === undefined && previous.playground?.active === undefined &&
    previous.puzzleArea?.fluteWheel === undefined &&
    next.dialogue === null && next.battle === null && next.arcade === null &&
    !next.journalOpen && next.transition === null && next.finale === null &&
    next.cutscene === undefined && next.playground?.active === undefined &&
    next.puzzleArea?.fluteWheel === undefined &&
    previous.puzzles === next.puzzles && previous.puzzleArea === next.puzzleArea
  );
}

/** True when tapping near Fae in the overworld has a live confirm action. */
export function hasOverworldTapAction(world: World, state: State, isResting: boolean): boolean {
  return (
    isResting || state.playground?.active !== undefined ||
    targetInteractable(world, state) !== undefined ||
    targetPuzzleAction(world, state) !== undefined ||
    targetPlaygroundProp(world, state) !== undefined || findRestSpot(world, state) !== null ||
    findPettableCompanion(world, state) !== null || findPebbleSkipSpot(world, state) !== null ||
    findNearbySanctuaryCritter(world, state) !== null
  );
}

/** True when an interactive NPC tool micro-event freshly activates. */
export function shouldPlayToolEventChime(
  prevEventId: string | null,
  nextEventId: string | null,
): boolean {
  return nextEventId !== null && nextEventId !== prevEventId;
}

/** Tracks live overworld tool micro-event transitions to trigger a celebration chime once. */
export function createToolEventChimeSync(onChime: () => void): {
  sync: (area: string, overworldActive: boolean, live: boolean, activeId: string | null) => void;
  reset: () => void;
} {
  let lastArea: string | null = null;
  let lastToolEventId: string | null = null;
  return {
    reset: () => { lastArea = null; lastToolEventId = null; },
    sync: (area, overworldActive, live, activeToolEventId) => {
      if (area !== lastArea) { lastArea = area; lastToolEventId = null; }
      if (!overworldActive) { lastToolEventId = null; return; }
      if (live && shouldPlayToolEventChime(lastToolEventId, activeToolEventId)) onChime();
      lastToolEventId = activeToolEventId;
    },
  };
}

/** Mounts ambient NPC chatter UI and plays a soft voice blip once per fresh line. */
export function createNpcChatterSync(
  world: World,
  uiRoot: HTMLElement,
  project: (s: State, w: number, h: number, suppress: string | null) => NpcChatterView | null,
  playChatter: (speaker: string) => void,
): (state: State, overworldFree: boolean, photoMode: boolean, paused: boolean) => void {
  const npcChatter = createNpcChatter(uiRoot);
  let lastChatterKey = "";
  return (state, overworldFree, photoMode, paused) => {
    const interactTarget = overworldFree ? targetInteractable(world, state) : undefined;
    const suppressNpcId =
      interactTarget !== undefined && interactTarget.id.startsWith("npc:")
        ? interactTarget.id.slice(4)
        : null;
    const chatterView =
      overworldFree && !photoMode && state.transition === null
        ? project(state, window.innerWidth, window.innerHeight, suppressNpcId)
        : null;
    npcChatter.render(chatterView);
    const chatterKey =
      chatterView !== null && chatterView.visible && chatterView.text !== ""
        ? `${chatterView.npcId}|${chatterView.text}`
        : "";
    if (chatterKey !== lastChatterKey) {
      lastChatterKey = chatterKey;
      if (!paused && state.area !== "harness" && chatterView !== null && chatterKey !== "") {
        playChatter(chatterView.speakerName);
      }
    }
  };
}

/** Handles overworld Confirm presses when no interactable is targeted. */
export function performOverworldConfirm(
  world: World,
  state: State,
  deps: {
    isResting: () => boolean;
    setResting: (spot: RestSpot | null, tick: number) => void;
    triggerPet: (id: string, tick: number) => void;
    triggerPebbleSkip?: (spot: PebbleSkipSpot, tick: number) => void;
    triggerSanctuaryHop?: (npcId: string, tick: number) => void;
    playEffect: (effect: CompanionAudioEffect) => void;
    lightHaptic: () => void;
  },
): void {
  if (deps.isResting()) { deps.setResting(null, state.tick); return; }
  const restSpot = findRestSpot(world, state);
  if (restSpot !== null) {
    deps.setResting(restSpot, state.tick); deps.playEffect("rest-sit"); return;
  }
  const companion = findPettableCompanion(world, state);
  if (companion !== null) {
    deps.triggerPet(companion.id, state.tick);
    deps.playEffect(petEffectForCompanion(companion.id)); deps.lightHaptic(); return;
  }
  const skipSpot = findPebbleSkipSpot(world, state);
  if (skipSpot !== null && deps.triggerPebbleSkip !== undefined) {
    deps.triggerPebbleSkip(skipSpot, state.tick);
    deps.playEffect("pebble-skip"); deps.lightHaptic(); return;
  }
  const critter = findNearbySanctuaryCritter(world, state);
  if (critter !== null && deps.triggerSanctuaryHop !== undefined) {
    deps.triggerSanctuaryHop(critter.id, state.tick);
    deps.playEffect("sanctuary-hop"); deps.lightHaptic();
  }
}

export type RibbonCelebrationSync = {
  reset: () => void;
  observe: (state: State, previousTick: number, records: { taco?: number }, live: boolean) => void;
};

export function hasNewlyFoundKeepsake(
  world: Pick<World, "storyVariable">,
  previous: Pick<State, "ink"> & Partial<Pick<State, "stickers">>,
  next: Pick<State, "ink"> & Partial<Pick<State, "stickers">>,
): boolean {
  const prevB = evaluateKeepsakeBlessings(world, { ink: previous.ink,
    stickers: previous.stickers ?? [] });
  const nextB = evaluateKeepsakeBlessings(world, { ink: next.ink, stickers: next.stickers ?? [] });
  return newlyAwakenedBlessings(prevB, nextB).length > 0 || BOSS_CHEST_SPECS.some((spec) =>
    world.storyVariable(previous.ink, spec.variable) !== true &&
    world.storyVariable(next.ink, spec.variable) === true);
}

export function hasNewlySharedHeart(
  world: Pick<World, "storyVariable">,
  previous: Pick<State, "ink"> & Partial<Pick<State, "stickers" | "party" | "finale">>,
  next: Pick<State, "ink"> & Partial<Pick<State, "stickers" | "party" | "finale">>,
): boolean {
  if (previous.ink === next.ink) return false;
  const toSlice = (
    s: Pick<State, "ink"> & Partial<Pick<State, "stickers" | "party" | "finale">>,
  ) => ({
    ink: s.ink, stickers: s.stickers ?? [], party: s.party ?? [], finale: s.finale ?? null,
  });
  return newlyCompletedHearts(
    heartToHeartSummary(world, toSlice(previous)),
    heartToHeartSummary(world, toSlice(next)),
  ).length > 0;
}

/** True when a recognized party companion (Maddie, Sue, Jordan) newly joined between ticks. */
export function hasNewlyJoinedPartyMember(
  previous: Pick<State, "party">,
  next: Pick<State, "party">,
): boolean {
  if (previous.party === next.party) return false;
  return newlyJoinedPartyMembers(
    previous.party.map((m) => m.id), next.party.map((m) => m.id),
  ).length > 0;
}

/** Watches live ticks for Ribbons, Blessings, Hearts, Gems, Party Joins & Learned Skills. */
export function createRibbonCelebrationSync(
  world: Pick<World, "stickers" | "arcade" | "storyVariable"> &
    Partial<Pick<World, "skills" | "levels" | "party">>,
  uiRoot: HTMLElement,
  onEarned: () => void,
): RibbonCelebrationSync {
  const toast = createRibbonToast(uiRoot);
  const blessingToast = createBlessingToast(uiRoot);
  const heartToast = createHeartToast(uiRoot);
  const gemToast = createGemToast(uiRoot);
  const partyToast = createPartyToast(uiRoot);
  const skillToast = createSkillToast(uiRoot);
  let lastSummary: MeritRibbonSummary | null = null;
  let lastBlessings: KeepsakeBlessingSummary | null = null;
  let lastHearts: HeartToHeartSummary | null = null;
  let lastGems: StarGemEntry[] | null = null;
  let lastPartyIds: string[] | null = null;
  let lastSkillBook: PartySkillBookSummary | null = null;
  let pendingGems: { entries: StarGemEntry[]; progress: GemToastProgress } | null = null;
  let pendingParty: { members: PartyToastMemberSpec[]; partySize: number } | null = null;
  let pendingSkills: { entries: SkillToastEntry[]; progress: SkillToastProgress } | null = null;
  let lastSnapshot: {
    stickers: State["stickers"]; prizes: State["prizes"]; caughtFish: State["caughtFish"];
    ink: string; party: State["party"]; encore: State["encore"];
    decor: State["decor"]; puzzles: State["puzzles"]; taco: number; cutscene: boolean;
    xp: number; inBattle: boolean;
  } | null = null;

  const reset = (): void => {
    lastSummary = null; lastBlessings = null; lastHearts = null;
    lastGems = null; lastPartyIds = null; lastSkillBook = null;
    pendingGems = null; pendingParty = null; pendingSkills = null;
    lastSnapshot = null;
    toast.clear(); blessingToast.clear(); heartToast.clear(); gemToast.clear();
    partyToast.clear(); skillToast.clear();
  };

  return {
    reset,
    observe: (state, previousTick, records, live) => {
      if (!live || state.tick <= previousTick) return;
      const taco = records.taco ?? 0;
      const cutscene = state.cutscene !== undefined;
      const inBattle = state.battle !== null;
      if (
        lastSnapshot !== null &&
        lastSnapshot.stickers === state.stickers && lastSnapshot.prizes === state.prizes &&
        lastSnapshot.caughtFish === state.caughtFish && lastSnapshot.ink === state.ink &&
        lastSnapshot.party === state.party && lastSnapshot.encore === state.encore &&
        lastSnapshot.decor === state.decor && lastSnapshot.puzzles === state.puzzles &&
        lastSnapshot.taco === taco && lastSnapshot.cutscene === cutscene &&
        lastSnapshot.xp === state.xp && lastSnapshot.inBattle === inBattle
      ) return;
      let chimed = false;
      const chime = (): void => { if (!chimed) { chimed = true; onEarned(); } };
      const nextSummary = evaluateMeritRibbons(world, state, records);
      const earned = newlyEarnedRibbons(lastSummary, nextSummary);
      if (earned.length > 0) {
        toast.enqueue(earned, { earned: nextSummary.earned, total: nextSummary.total });
        chime();
      }
      const nextBlessings = evaluateKeepsakeBlessings(world, state);
      const awakened = newlyAwakenedBlessings(lastBlessings, nextBlessings);
      if (awakened.length > 0) {
        blessingToast.enqueue(awakened, {
          active: nextBlessings.active, total: nextBlessings.total,
        });
        chime();
      }
      if (lastHearts === null || !cutscene) {
        const nextHearts = heartToHeartSummary(world, state);
        const shared = newlyCompletedHearts(lastHearts, nextHearts);
        if (shared.length > 0) {
          const revealed = world.storyVariable(state.ink, "milo_revealed") === true;
          heartToast.enqueue(shared, {
            completed: nextHearts.completed, total: nextHearts.total,
          }, revealed);
          chime();
        }
        lastHearts = nextHearts;
      }
      const nextGems = journalStarGems(world, state);
      const foundGems = newlyFoundStarGems(lastGems, nextGems);
      if (foundGems.length > 0) {
        const progress: GemToastProgress = {
          found: nextGems.filter((g) => g.found).length, total: nextGems.length, gems: nextGems,
        };
        if (cutscene) {
          pendingGems = { entries: [...(pendingGems?.entries ?? []), ...foundGems], progress };
        } else { gemToast.enqueue(foundGems, progress); chime(); }
      }
      if (!cutscene && pendingGems !== null) {
        gemToast.enqueue(pendingGems.entries, pendingGems.progress); pendingGems = null; chime();
      }
      const nextPartyIds = state.party.map((m) => m.id);
      const joined = newlyJoinedPartyMembers(lastPartyIds, nextPartyIds);
      if (joined.length > 0) {
        const partySize = 1 + state.party.length;
        if (cutscene) {
          pendingParty = { members: [...(pendingParty?.members ?? []), ...joined], partySize };
        } else { partyToast.enqueue(joined, partySize); chime(); }
      }
      if (!cutscene && pendingParty !== null) {
        partyToast.enqueue(pendingParty.members, pendingParty.partySize);
        pendingParty = null; chime();
      }
      if (world.skills !== undefined && world.levels !== undefined) {
        const nextBook = evaluatePartySkillBook(
          { skills: world.skills, levels: world.levels, party: world.party ?? {} }, state,
        );
        const learned = newlyLearnedSkillToasts(lastSkillBook, nextBook);
        if (learned.length > 0) {
          const progress: SkillToastProgress = {
            learned: nextBook.learnedTotal, total: nextBook.totalSkills,
          };
          if (cutscene || inBattle) {
            pendingSkills = { entries: [...(pendingSkills?.entries ?? []), ...learned], progress };
          } else { skillToast.enqueue(learned, progress); chime(); }
        }
        if (!cutscene && !inBattle && pendingSkills !== null) {
          skillToast.enqueue(pendingSkills.entries, pendingSkills.progress);
          pendingSkills = null; chime();
        }
        lastSkillBook = nextBook;
      }
      lastSummary = nextSummary; lastBlessings = nextBlessings;
      lastGems = nextGems; lastPartyIds = nextPartyIds;
      lastSnapshot = {
        stickers: state.stickers, prizes: state.prizes, caughtFish: state.caughtFish,
        ink: state.ink, party: state.party, encore: state.encore,
        decor: state.decor, puzzles: state.puzzles, taco, cutscene, xp: state.xp, inBattle,
      };
    },
  };
}

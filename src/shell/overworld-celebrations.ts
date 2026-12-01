import type { State, World } from "../core";
import { evaluateKeepsakeBlessings, type KeepsakeBlessingSummary } from "../core/blessings";
import { heartToHeartSummary, type HeartToHeartSummary } from "../core/heart-to-hearts";
import { journalStarGems, type StarGemEntry } from "../core/journal-progress";
import { evaluateMeritRibbons, newlyEarnedRibbons, type MeritRibbonSummary } from "../core/ribbons";
import { evaluatePartySkillBook, type PartySkillBookSummary } from "../core/skills";
import { BOSS_CHEST_SPECS } from "../render/boss-chest-math";
import { createBlessingToast, newlyAwakenedBlessings } from "../ui/blessing-toast";
import { createGemToast, newlyFoundStarGems, type GemToastProgress } from "../ui/gem-toast";
import { createHeartToast, newlyCompletedHearts } from "../ui/heart-toast";
import {
  createPartyToast, newlyJoinedPartyMembers, type PartyToastMemberSpec,
} from "../ui/party-toast";
import { createRibbonToast } from "../ui/ribbon-toast";
import {
  createSkillToast, newlyLearnedSkillToasts, type SkillToastEntry, type SkillToastProgress,
} from "../ui/skill-toast";

export type CelebrationBurstKind =
  | "ribbon-earned" | "gem-found" | "heart-shared" | "party-join" | "skill-learned";
const CELEBRATION_PRIORITY: Readonly<Record<CelebrationBurstKind, number>> = {
  "ribbon-earned": 0, "skill-learned": 1, "heart-shared": 2, "gem-found": 3, "party-join": 4,
};
export function pickCelebrationBurstKind(
  current: CelebrationBurstKind | null, next: CelebrationBurstKind,
): CelebrationBurstKind {
  return current === null || CELEBRATION_PRIORITY[next] > CELEBRATION_PRIORITY[current]
    ? next : current;
}
export type RibbonCelebrationSync = {
  reset: () => void;
  observe: (
    state: State, previousTick: number, records: { taco?: number }, live: boolean,
  ) => CelebrationBurstKind | null;
};

export function hasNewlyFoundKeepsake(
  world: Pick<World, "storyVariable">,
  previous: Pick<State, "ink"> & Partial<Pick<State, "stickers">>,
  next: Pick<State, "ink"> & Partial<Pick<State, "stickers">>,
): boolean {
  const prevB = evaluateKeepsakeBlessings(world, {
    ink: previous.ink, stickers: previous.stickers ?? [],
  });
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
  previous: Pick<State, "party">, next: Pick<State, "party">,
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
  uiRoot: HTMLElement, onEarned: (kind: CelebrationBurstKind) => void,
): RibbonCelebrationSync {
  const toast = createRibbonToast(uiRoot); const blessingToast = createBlessingToast(uiRoot);
  const heartToast = createHeartToast(uiRoot); const gemToast = createGemToast(uiRoot);
  const partyToast = createPartyToast(uiRoot); const skillToast = createSkillToast(uiRoot);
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
    pendingGems = null; pendingParty = null; pendingSkills = null; lastSnapshot = null;
    toast.clear(); blessingToast.clear(); heartToast.clear(); gemToast.clear();
    partyToast.clear(); skillToast.clear();
  };

  return {
    reset,
    observe: (state, previousTick, records, live) => {
      if (!live || state.tick <= previousTick) return null;
      const taco = records.taco ?? 0;
      const cutscene = state.cutscene !== undefined; const inBattle = state.battle !== null;
      if (
        lastSnapshot !== null &&
        lastSnapshot.stickers === state.stickers && lastSnapshot.prizes === state.prizes &&
        lastSnapshot.caughtFish === state.caughtFish && lastSnapshot.ink === state.ink &&
        lastSnapshot.party === state.party && lastSnapshot.encore === state.encore &&
        lastSnapshot.decor === state.decor && lastSnapshot.puzzles === state.puzzles &&
        lastSnapshot.taco === taco && lastSnapshot.cutscene === cutscene &&
        lastSnapshot.xp === state.xp && lastSnapshot.inBattle === inBattle
      ) return null;
      let chimed: CelebrationBurstKind | null = null;
      const chime = (kind: CelebrationBurstKind): void => {
        chimed = pickCelebrationBurstKind(chimed, kind);
      };
      const nextSummary = evaluateMeritRibbons(world, state, records);
      const earned = newlyEarnedRibbons(lastSummary, nextSummary);
      if (earned.length > 0) {
        toast.enqueue(earned, { earned: nextSummary.earned, total: nextSummary.total });
        chime("ribbon-earned");
      }
      const nextBlessings = evaluateKeepsakeBlessings(world, state);
      const awakened = newlyAwakenedBlessings(lastBlessings, nextBlessings);
      if (awakened.length > 0) {
        blessingToast.enqueue(awakened, {
          active: nextBlessings.active, total: nextBlessings.total,
        });
        chime("ribbon-earned");
      }
      if (lastHearts === null || !cutscene) {
        const nextHearts = heartToHeartSummary(world, state);
        const shared = newlyCompletedHearts(lastHearts, nextHearts);
        if (shared.length > 0) {
          const revealed = world.storyVariable(state.ink, "milo_revealed") === true;
          heartToast.enqueue(shared, {
            completed: nextHearts.completed, total: nextHearts.total,
          }, revealed);
          chime("heart-shared");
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
        } else { gemToast.enqueue(foundGems, progress); chime("gem-found"); }
      }
      if (!cutscene && pendingGems !== null) {
        gemToast.enqueue(pendingGems.entries, pendingGems.progress); pendingGems = null;
        chime("gem-found");
      }
      const nextPartyIds = state.party.map((m) => m.id);
      const joined = newlyJoinedPartyMembers(lastPartyIds, nextPartyIds);
      if (joined.length > 0) {
        const partySize = 1 + state.party.length;
        if (cutscene) {
          pendingParty = { members: [...(pendingParty?.members ?? []), ...joined], partySize };
        } else { partyToast.enqueue(joined, partySize); chime("party-join"); }
      }
      if (!cutscene && pendingParty !== null) {
        partyToast.enqueue(pendingParty.members, pendingParty.partySize);
        pendingParty = null; chime("party-join");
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
          } else { skillToast.enqueue(learned, progress); chime("skill-learned"); }
        }
        if (!cutscene && !inBattle && pendingSkills !== null) {
          skillToast.enqueue(pendingSkills.entries, pendingSkills.progress);
          pendingSkills = null; chime("skill-learned");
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
      if (chimed !== null) onEarned(chimed); return chimed;
    },
  };
}

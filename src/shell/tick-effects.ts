import { autosaveNeeded, blankInput, STAR_GEM_VARIABLES,
  type ActionFrame, type Event, type Point, type State, type World } from "../core";
import { pushableReset } from "../core/sound-cues";
import type { GameSettingsController } from "../platform/game-settings";
import type { MinigameRecordsController } from "../platform/minigame-records";
import { findSanctuaryCritterByKnot } from "../render/micro-delights";
import type { GameView } from "../render/view";
import type { ArcadeRecordBadge } from "../ui/arcade-popups";
import type { ClubhouseHubController } from "../ui/clubhouse-hub";
import type { AudioSyncController } from "./audio-sync";
import { creditsConfirmAllowed } from "./credits-flow";
import type { DiscoveryController } from "./discoveries";
import { collectLevelUpNotices, isOverworldConfirm, performOverworldConfirm, resolveArcadeOutcome,
  shouldClearRest, type AreaBannerTracker, type RibbonCelebrationSync } from "./feedback";
import type { InputShortcutsController } from "./input-shortcuts";
import type { NavPathFollower } from "./nav-steer";
import { hasNewlyFoundKeepsake, hasNewlyJoinedPartyMember,
  hasNewlySharedHeart } from "./overworld-feedback";
import type { SaveSession } from "./save-storage";
import type { TitleSlotController } from "./title-flow";
import type { VitalsController } from "./vitals-flow";
export type SwallowButton = "confirm" | "cancel" | "menu";
export type PostStepInput = {
  previous: State; state: State; input: ActionFrame; events: readonly Event[];
  confirmEdge: boolean; dismissedLevelUp: boolean; paused: boolean; harnessStepping: boolean;
};
export type TickEffectsDeps = {
  world: World; qaEnabled: boolean; view: GameView; audioSync: AudioSyncController;
  gameSettings: GameSettingsController; minigameRecords: MinigameRecordsController;
  saveSession: SaveSession; navFollower: NavPathFollower; bannerTracker: AreaBannerTracker;
  swallowed: Set<SwallowButton>; swallowFromFrame: (frame: ActionFrame) => void;
  areaLoader: { syncTransition: (t: State["transition"], stepping: boolean) => void };
  vitals: VitalsController; ribbonSync: RibbonCelebrationSync; discoveries: DiscoveryController;
  titleCtrl: TitleSlotController; clubhouseHub: ClubhouseHubController;
  isQaRestricted: () => boolean;
  stepQaMenu: (frame: ActionFrame, previous: ActionFrame) => boolean;
  isEncoreShrineOpen: () => boolean; openEncoreShrine: () => void;
  handleCancelEdge: InputShortcutsController["handleCancelEdge"];
};
type BurstSlice = Pick<State, "area" | "battle" | "puzzles" | "ink"> &
  Partial<Pick<State, "lantern" | "dialogue" | "puzzleArea" | "stickers" | "party" | "finale">>;
/** Pure detector for overworld level-up, party-join, Star Gem, keepsake, heart & tool bursts. */
export function overworldCelebrationBurstForTick(
  world: Pick<World, "storyVariable">, previous: BurstSlice, next: BurstSlice,
  events?: readonly Event[],
): "level-up" | "party-join" | "gem-found" | "keepsake-found" | "heart-shared" | "puzzle-solve"
  | "lantern-on" | "flute-play" | "lasso-snap" | null {
  if (next.battle === null && events?.some((e) => e.type === "level-up")) return "level-up";
  if (previous.area !== next.area || previous.battle !== null || next.battle !== null) return null;
  if (previous.party !== undefined && next.party !== undefined &&
    hasNewlyJoinedPartyMember({ party: previous.party }, { party: next.party }))
    return "party-join";
  let prevGems = 0; let nextGems = 0;
  for (const v of STAR_GEM_VARIABLES) {
    if (Boolean(world.storyVariable(previous.ink, v))) prevGems += 1;
    if (Boolean(world.storyVariable(next.ink, v))) nextGems += 1;
  }
  if (nextGems > prevGems) return "gem-found";
  if (previous.ink !== next.ink) {
    if (hasNewlyFoundKeepsake(world, previous, next)) return "keepsake-found";
    if (hasNewlySharedHeart(world, previous, next)) return "heart-shared";
  }
  const prevPuzzles = Object.values(previous.puzzles ?? {}).filter(Boolean).length;
  const nextPuzzles = Object.values(next.puzzles ?? {}).filter(Boolean).length;
  if (nextPuzzles > prevPuzzles) return "puzzle-solve";
  if (!previous.lantern && next.lantern === true) return "lantern-on";
  const prevLasso = previous.puzzleArea?.lasso; const nextLasso = next.puzzleArea?.lasso;
  if (nextLasso !== undefined && nextLasso.tick === 0 &&
      (prevLasso === undefined || prevLasso.tick !== 0)) return "lasso-snap";
  const sound = next.dialogue?.sound;
  const isFlute = sound === "flute" || (sound !== undefined && sound.startsWith("flute-"));
  const fresh = previous.dialogue === null || previous.ink !== next.ink ||
    previous.dialogue?.sound !== sound;
  return previous.puzzleArea?.fluteWheel === undefined &&
    next.puzzleArea?.fluteWheel === undefined && isFlute && fresh ? "flute-play" : null;
}
/** Pure detector returning the restored pushable home point when a pushable resets on a tick. */
export function resetPushablePointForTick(
  world: Pick<World, "areas">, previous: Pick<State, "area" | "battle" | "puzzleArea">,
  next: Pick<State, "area" | "battle" | "puzzleArea" | "player">,
): Point | null {
  if (previous.area !== next.area || previous.battle !== null || next.battle !== null) return null;
  const prevMap = previous.puzzleArea?.pushables; const nextMap = next.puzzleArea?.pushables;
  if (!pushableReset(prevMap, nextMap) || prevMap === undefined) return null;
  const resetId = Object.keys(prevMap).find((id) => nextMap?.[id] === undefined);
  const def = resetId === undefined ? undefined
    : world.areas[next.area]?.puzzles?.pushables?.find((p) => p.id === resetId);
  return def !== undefined ? { x: def.x, y: def.y } : { x: next.player.x, y: next.player.y };
}
export type ClubhouseActivitySnapshot = {
  toolTiers: string; treats: string; blooms: string; decor: string; };
const countSig = (m: Readonly<Record<string, number | undefined>> | undefined): string => m ===
  undefined ? "" : Object.entries(m).filter((e): e is [string, number] => (e[1] ?? 0) > 0)
  .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)).map(([k, v]) => `${k}:${v}`).join(",");
/** Builds a lightweight immutable snapshot of workbench, garden-bloom & room-decor state. */
export function snapshotClubhouseActivity(
  s: Pick<State, "toolTiers" | "treats" | "garden" | "decor">): ClubhouseActivitySnapshot {
  const t = s.toolTiers; const d = s.decor;
  return { toolTiers: `${t?.lantern ?? 1}|${t?.lasso ?? 1}|${t?.flute ?? 1}`,
    treats: countSig(s.treats), blooms: countSig(s.garden?.blooms),
    decor: [d?.swatch ?? "classic", d?.unlockedSwatches?.join(",") ?? "", d?.pedestals ? "1" : "0",
      d?.bedroomSlots === undefined ? "auto" : d.bedroomSlots.join(","), d?.visitorOffset ?? 0,
    ].join("|") };
}
/** Pure detector for Clubhouse Workbench crafting or Room Decor styling bursts on overlay close. */
export function clubhouseCloseBurstKind(before: ClubhouseActivitySnapshot,
  after: ClubhouseActivitySnapshot): "workbench-craft" | "decor-style" | null {
  if (before.toolTiers !== after.toolTiers || before.treats !== after.treats ||
      before.blooms !== after.blooms) return "workbench-craft";
  return before.decor !== after.decor ? "decor-style" : null;
}
/** Coordinates shell tick gating, credits return, level-up notices, and post-step side effects. */
export function createTickEffects(deps: TickEffectsDeps) {
  const { world, qaEnabled, view, audioSync, gameSettings, minigameRecords, saveSession,
    navFollower, bannerTracker, swallowed, swallowFromFrame, areaLoader, vitals, ribbonSync,
    discoveries, titleCtrl, clubhouseHub, handleCancelEdge } = deps;
  const { playEffect, lightHaptic } = audioSync;
  let arcadeRec: ArcadeRecordBadge | null = null; let fishStreak = 0;
  let pendingArcadeBest = false; let pendingEncoreTrophy = false;
  let lastFinale: State["finale"] = null; let creditsTicks = 0;
  let titlePrevious: ActionFrame = blankInput(); let cancelDown = false;
  let clubOpenSnap: ClubhouseActivitySnapshot | null = null;
  let lastClubSnap: ClubhouseActivitySnapshot | null = null; let lastClubArea: string | null = null;
  let endingSnapshot: State | null = null; const levelUpNotices: string[] = [];
  return {
    activeArcadeRecord: (): ArcadeRecordBadge | null => arcadeRec,
    hasLevelUpNotice: (): boolean => levelUpNotices.length > 0,
    currentLevelUpNotice: (): string | null => levelUpNotices[0] ?? null,
    consumeLevelUp: (edge: boolean): boolean => {
      const ok = levelUpNotices.length > 0 && edge; if (ok) levelUpNotices.shift(); return ok; },
    syncOverlayFrame: (f: ActionFrame): void => { titlePrevious = f; cancelDown = f.cancel; },
    resetCancelDown: (): void => { cancelDown = false; },
    resetTransient: (): void => { arcadeRec = null; pendingArcadeBest = false; fishStreak = 0;
      pendingEncoreTrophy = false; clubOpenSnap = null; lastClubSnap = null; lastClubArea = null;
      levelUpNotices.length = 0; },
    resetFinale: (): void => {
      endingSnapshot = null; creditsTicks = 0; lastFinale = null; cancelDown = false; },
    filterFrame: (frame: ActionFrame, battlePeekOpen: boolean): ActionFrame | null => {
      if (deps.stepQaMenu(frame, titlePrevious)) {
        titlePrevious = frame; cancelDown = frame.cancel; return null; }
      if (titleCtrl.mode() !== null) {
        titleCtrl.stepTick(frame, titlePrevious); titlePrevious = frame; cancelDown = frame.cancel;
        if (titleCtrl.mode() === null) swallowFromFrame(frame); return null; }
      if (discoveries.stepTick(frame)) return null;
      for (const button of swallowed) if (!frame[button]) swallowed.delete(button);
      const cancelEdge = frame.cancel && !cancelDown; cancelDown = frame.cancel;
      if (cancelEdge && handleCancelEdge(swallowed.has("cancel")) === "consume-tick") return null;
      if (clubhouseHub.isAnyOpen()) { clubOpenSnap ??= lastClubSnap; return null; }
      if (deps.isEncoreShrineOpen()) return null;
      return { ...frame, confirm: frame.confirm && !swallowed.has("confirm"),
        cancel: frame.cancel && !swallowed.has("cancel"),
        menu: frame.menu && !swallowed.has("menu"),
        ...(battlePeekOpen ? { flute: false, lasso: false } : {}) };
    },
    stepCredits: (state: State, confirmEdge: boolean): State | null => {
      if (state.finale !== "credits" || !creditsConfirmAllowed(++creditsTicks, confirmEdge))
        return null;
      if (endingSnapshot === null) throw new Error("credits closed with no dream to go back to");
      return endingSnapshot;
    },
    afterStep: (a: PostStepInput): void => {
      const { previous, state, input, events, confirmEdge, dismissedLevelUp, paused } = a;
      view.observeNpcTick(state);
      if (view.stepMicroDelights(state).beachBallKicked) { playEffect("beach-ball-boop");
        lightHaptic(); }
      if (!paused && !a.harnessStepping && state.tick !== previous.tick) saveSession.markDirty();
      const sameArea = state.area === previous.area;
      let clubBurst: "workbench-craft" | "decor-style" | null = null;
      if (!clubhouseHub.isAnyOpen()) {
        const curSnap = snapshotClubhouseActivity(state);
        if (clubOpenSnap !== null) {
          clubBurst = state.battle === null && sameArea
            ? clubhouseCloseBurstKind(clubOpenSnap, curSnap) : null;
          clubOpenSnap = null;
        } else if (lastClubSnap !== null && lastClubArea === state.area && state.battle === null &&
          sameArea && (state.area === "clubhouse" || state.area === "bedroom") &&
          lastClubSnap.decor !== snapshotClubhouseActivity(previous).decor)
          clubBurst = "decor-style";
        lastClubSnap = curSnap; lastClubArea = state.area;
      }
      if (!sameArea) { navFollower.clear();
        audioSync.playAreaEntryBell(previous.area, state.area, !paused && !a.harnessStepping); }
      const sanctuaryPt = (id: string) =>
        world.areas[state.area]?.npcs.find((n) => n.id === id)?.point ?? state.player;
      const hopSanctuary = (id: string, tick: number): void => { view.triggerSanctuaryHop(id, tick);
        view.triggerHealBurst("sanctuary-pet", sanctuaryPt(id)); };
      if (previous.dialogue !== null && state.dialogue === null && sameArea) {
        const c = findSanctuaryCritterByKnot(world, state, previous.dialogue.knot);
        if (c !== null) { hopSanctuary(c.id, state.tick); playEffect("sanctuary-hop");
          lightHaptic(); }
      }
      const arcade = resolveArcadeOutcome(world, previous, state, gameSettings.gentleTiming(),
        minigameRecords, fishStreak, arcadeRec);
      arcadeRec = arcade.record; fishStreak = arcade.fishStreak;
      if (arcade.record?.isNewBest) pendingArcadeBest = true;
      if ((state.encore?.trophies.length ?? 0) > (previous.encore?.trophies.length ?? 0))
        pendingEncoreTrophy = true;
      const encoreTrophy = previous.battle !== null && state.battle === null && pendingEncoreTrophy;
      if (encoreTrophy) pendingEncoreTrophy = false;
      if (previous.arcade !== null && state.arcade === null && pendingArcadeBest) {
        pendingArcadeBest = false;
        if (state.battle === null && sameArea) { view.triggerHealBurst("arcade-best");
          playEffect("arcade-best"); audioSync.celebrateHaptic(); }
      }
      if (shouldClearRest(input, previous, state)) { if (view.isResting())
        view.setResting(null, state.tick); vitals.setRestSpot(null); }
      if (isOverworldConfirm(confirmEdge, dismissedLevelUp, previous, state)) {
        performOverworldConfirm(world, state, {
          isResting: () => view.isResting(),
          setResting: (spot, t) => { view.setResting(spot, t); vitals.setRestSpot(spot); },
          triggerPet: (id, t) => {
            const pt = state.party.find((m) => m.id === id) ?? state.player;
            view.triggerPet(id, t); const kind = id === "maddie" ? "maddie-pet" : "sanctuary-pet";
            view.triggerHealBurst(kind, { x: pt.x, y: pt.y });
          },
          triggerPebbleSkip: (spot, t) => {
            view.triggerPebbleSkip(spot, t); view.triggerHealBurst("pebble-skip", spot.launch);
          },
          triggerSanctuaryHop: hopSanctuary, playEffect, lightHaptic,
        });
      }
      bannerTracker.update(world, previous, state);
      areaLoader.syncTransition(state.transition, a.harnessStepping);
      if (state.finale !== lastFinale) {
        if (qaEnabled) console.log(`[cloverhollow] finale ${state.finale ?? "null"}`);
        lastFinale = state.finale; if (state.finale === "credits") creditsTicks = 0;
      }
      levelUpNotices.push(...collectLevelUpNotices(world, events)); vitals.handleEvents(events);
      for (const e of events) {
        if (e.type === "ending-save") { endingSnapshot = e.state;
          if (!deps.isQaRestricted()) void saveSession.saveState(e.state);
        } else if (e.type === "open-encore-shrine") deps.openEncoreShrine();
        else if (e.type === "open-decor") { clubOpenSnap = snapshotClubhouseActivity(state);
          clubhouseHub.decorPicker.open(e.room);
        } else if (e.type === "open-workbench") { clubOpenSnap = snapshotClubhouseActivity(state);
          clubhouseHub.workbench.open(e.tab); }
      }
      audioSync.emitTickFeedback(previous, state, arcade.goldenCooked);
      const liveTick = !paused && !a.harnessStepping && titleCtrl.mode() === null;
      const c = ribbonSync.observe(state, previous.tick, minigameRecords.records(), liveTick);
      const b = liveTick ? overworldCelebrationBurstForTick(world, previous, state, events) : null;
      const burst = b === c || (b === "level-up" && c === "skill-learned") ? null : b;
      const resetPt = burst === null ? resetPushablePointForTick(world, previous, state) : null;
      if (burst !== null) view.triggerHealBurst(burst);
      else if (clubBurst !== null) view.triggerHealBurst(clubBurst);
      else if (encoreTrophy && sameArea) view.triggerHealBurst("encore-trophy");
      else if (previous.battle?.encore !== undefined && previous.battle.phase === "reward" &&
        state.battle === null) view.triggerHealBurst("encore-win");
      else if (resetPt !== null) view.triggerHealBurst("puzzle-reset", resetPt);
      discoveries.observe(state, liveTick);
      if (!deps.isQaRestricted() && autosaveNeeded(previous, state)) void saveSession.save();
    },
  };
}

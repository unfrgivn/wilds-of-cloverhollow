import type { Point, State, World } from "../core";
import { resolveStoryHint } from "../core/story-hint";
import { resolveWayfinder } from "../core/wayfinder";
import type { CompanionAudioEffect } from "../platform/audio-effects";
import type { GuidingButterflySummonMeta } from "../render/guiding-butterfly";
import type { HealBurstKind } from "../render/overworld-heal-vfx";
import { createMaddieHint, type MaddieHintControl } from "./maddie-hint";

export type AskMaddieViewTarget = {
  summonGuidingButterfly: (origin: Point, target: Point, meta: GuidingButterflySummonMeta) => void;
  clearGuidingButterfly: () => void; isGuidingButterflyActive: () => boolean;
  triggerHealBurst?: (kind: HealBurstKind, anchor?: Point) => void;
};

export type AskMaddieWayfinderPref = {
  isWayfinderEnabled: () => boolean;
  subscribeWayfinderPref: (listener: () => void) => () => void;
  toggleWayfinderPref: () => void;
};

export type AskMaddieControllerDeps = {
  world: Pick<World, "areas" | "storyVariable">; uiRoot: HTMLElement;
  getState: () => State; canSummon: () => boolean; view: AskMaddieViewTarget;
  wayfinderPref: AskMaddieWayfinderPref; playEffect: (effect: CompanionAudioEffect) => void;
  lightHaptic: () => void; invalidate: () => void; isWayfinderEnabled?: () => boolean;
};

export type AskMaddieController = {
  summon: () => boolean; sync: (overworldFree: boolean, photoMode: boolean, area: string) => void;
  clear: () => void; isActive: () => boolean; isEnabled: () => boolean; togglePref: () => void;
};

/**
 * Coordinates Ask Maddie triggers (keyboard `H`, gamepad `R3`/`LB+Y`, paw-compass pill,
 * and petting Maddie): resolves the current wayfinder target, summons the golden butterfly,
 * shows Maddie's cozy hint bubble, plays audio/haptics, and cleans up on area/overlay changes.
 */
export function createAskMaddieController(deps: AskMaddieControllerDeps): AskMaddieController {
  const hint: MaddieHintControl = createMaddieHint(deps.uiRoot);
  const enabledCheck = (): boolean =>
    deps.isWayfinderEnabled !== undefined
      ? deps.isWayfinderEnabled() : deps.wayfinderPref.isWayfinderEnabled();
  if (deps.isWayfinderEnabled === undefined) {
    deps.wayfinderPref.subscribeWayfinderPref(deps.invalidate);
  }
  let summonedArea: string | null = null;
  const clear = (): void => {
    summonedArea = null; deps.view.clearGuidingButterfly(); hint.hide();
  };
  const isActive = (): boolean => deps.view.isGuidingButterflyActive() || hint.isVisible();
  const summon = (): boolean => {
    if (!enabledCheck() || !deps.canSummon()) return false;
    const state = deps.getState();
    if (state.area === "harness" || state.playground?.active !== undefined) return false;
    const result = resolveWayfinder(deps.world, state);
    const storyHint = resolveStoryHint(deps.world, state);
    const maddie = state.party.find((member) => member.id === "maddie");
    const origin: Point = maddie !== undefined
      ? { x: maddie.x, y: maddie.y - 52 }
      : { x: state.player.x, y: state.player.y - 60 };
    const hoverTarget: Point = result.complete
      ? origin : { x: result.nextPoint.x, y: result.nextPoint.y - 44 };
    const burstAnchor: Point = maddie !== undefined
      ? { x: maddie.x, y: maddie.y } : { x: state.player.x, y: state.player.y };
    deps.view.summonGuidingButterfly(origin, hoverTarget, {
      area: state.area, targetArea: result.targetArea, complete: result.complete,
    });
    deps.view.triggerHealBurst?.("wayfinder-ping", burstAnchor);
    hint.show(storyHint.maddieLine, {
      chapter: storyHint.chapter, whereNext: storyHint.whereNext,
      whatToDo: storyHint.whatToDo, routeNames: storyHint.routeNames, complete: result.complete,
    });
    summonedArea = state.area;
    deps.playEffect("pet-cat"); deps.lightHaptic();
    deps.playEffect("tool-sparkle"); deps.invalidate();
    return true;
  };

  const sync = (overworldFree: boolean, photoMode: boolean, area: string): void => {
    const areaChanged = summonedArea !== null && summonedArea !== area;
    const inPlayground = deps.getState().playground?.active !== undefined;
    if (!overworldFree || photoMode || area === "harness" || inPlayground ||
      !enabledCheck() || areaChanged) {
      if (isActive() || summonedArea !== null) clear();
    }
  };

  return {
    summon, sync, clear, isActive, isEnabled: enabledCheck,
    togglePref: () => { deps.wayfinderPref.toggleWayfinderPref(); },
  };
}

import type { AtlasImage } from "./atlas";
import type { HudInputMode } from "./hud-hints";
import { getGentleTiming } from "../platform/game-settings";
import {
  buildEncoreShrineView, startEncoreBattle,
  type EncoreModifierId, type State, type TextSpeed, type World,
} from "../core";
import type { ShortcutEncoreControl } from "../shell/input-shortcuts";
import { createEncoreShrine } from "./encore-shrine";
import { previewEncoreRematchOdds } from "./encore-shrine-odds";

export {
  bossCrestSvg, encoreFooterHint, makeEncoreSvg, makeTrophyImg, MODIFIER_SHORT_NAMES, starSvg,
} from "./encore-shrine-icons";

export type EncoreShrineSession = {
  isOpen: () => boolean;
  open: () => void;
  closeSilent: () => void;
  render: (state: State, inputMode?: HudInputMode, touchActive?: boolean) => void;
  shortcuts: () => ShortcutEncoreControl;
};

/** Wires the Dream Memory Shrine modal, boss art warming, and battle launch into the shell. */
export function mountEncoreShrineSession(deps: {
  uiRoot: HTMLElement;
  world: World;
  getState: () => State;
  setState: (next: State) => void;
  stickerArt: (critterId: string, frameName: string) => AtlasImage | null;
  warmEncoreArt: (bossIds: readonly string[]) => Promise<void>;
  warmBattlePortraits: (state: State) => Promise<void>;
  ensureCritterAtlas: (critterId: string) => Promise<void>;
  textSpeed: () => TextSpeed;
  playEffect: (effect: "card-open" | "card-close" | "toggle-on" | "toggle-off") => void;
  playCue: (cue: "choice-move" | "battle-start", tick: number) => void;
  lightHaptic: () => void;
  swallow: (button: "confirm" | "cancel") => void;
  clearTaps: () => void;
  releasePointer: () => void;
  invalidate: () => void;
}): EncoreShrineSession {
  const shrine = createEncoreShrine(deps.uiRoot);
  let launching = false;
  let silentClose = false;
  let lastInputMode: HudInputMode = "keyboard";
  let lastTouchActive = false;

  shrine.onSelect(() => {
    deps.playCue("choice-move", deps.getState().tick);
    deps.invalidate();
  });
  shrine.onToggle((active) => {
    deps.playEffect(active ? "toggle-on" : "toggle-off");
    deps.lightHaptic();
    deps.invalidate();
  });
  shrine.onClose(() => {
    if (!silentClose) {
      deps.playEffect("card-close");
      deps.swallow("cancel");
      deps.clearTaps();
      deps.invalidate();
    }
  });
  shrine.onLaunch((bossId, modifiers) => {
    if (launching) return;
    launching = true;
    const launch = async (): Promise<void> => {
      try {
        await Promise.all([
          deps.ensureCritterAtlas(bossId),
          deps.warmBattlePortraits(deps.getState()),
        ]);
        const started = startEncoreBattle(
          deps.world, deps.getState(), bossId, modifiers, deps.textSpeed(),
        );
        if (started.battle !== null) {
          silentClose = true;
          shrine.close();
          silentClose = false;
          deps.swallow("confirm");
          deps.clearTaps();
          deps.setState(started);
          deps.playCue("battle-start", started.tick);
          deps.lightHaptic();
          deps.invalidate();
        }
      } finally {
        launching = false;
      }
    };
    void launch();
  });

  const shrineParams = (state: State, inputMode: HudInputMode, touchActive: boolean) => ({
    view: buildEncoreShrineView(deps.world, state),
    stickerArt: deps.stickerArt,
    oddsFor: (bossId: string, modifiers: readonly EncoreModifierId[]) =>
      previewEncoreRematchOdds(deps.world, state, bossId, modifiers, getGentleTiming()),
    inputMode,
    touchActive,
  });

  const open = (): void => {
    const state = deps.getState();
    const params = shrineParams(state, lastInputMode, lastTouchActive);
    if (!params.view.unlocked) return;
    deps.releasePointer();
    deps.clearTaps();
    shrine.open(params);
    deps.playEffect("card-open");
    deps.lightHaptic();
    deps.invalidate();
    const unlockedIds = params.view.bosses.filter((b) => b.unlocked).map((b) => b.critterId);
    void deps.warmEncoreArt(unlockedIds).then(() => {
      if (!shrine.isOpen()) return;
      shrine.sync(shrineParams(deps.getState(), lastInputMode, lastTouchActive));
      deps.invalidate();
    });
  };

  const closeSilent = (): void => {
    if (!shrine.isOpen()) return;
    silentClose = true;
    shrine.close();
    silentClose = false;
  };

  const render = (
    state: State,
    inputMode: HudInputMode = "keyboard",
    touchActive = false,
  ): void => {
    lastInputMode = inputMode;
    lastTouchActive = touchActive;
    if (shrine.isOpen()) shrine.sync(shrineParams(state, inputMode, touchActive));
    const encore = state.battle?.encore;
    shrine.renderBattleBanner({
      visible: encore !== undefined && state.battle?.phase !== "rest",
      modifiers: encore?.modifiers ?? [],
    });
  };

  return {
    isOpen: shrine.isOpen,
    open,
    closeSilent,
    render,
    shortcuts: () => ({
      isOpen: shrine.isOpen,
      close: shrine.close,
      stepNav: shrine.stepNav,
      cycleModifier: shrine.cycleModifier,
      activateLaunch: shrine.activateLaunch,
      handleKeydown: shrine.handleKeydown,
    }),
  };
}

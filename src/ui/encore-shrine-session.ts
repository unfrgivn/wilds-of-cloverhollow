import type { AtlasImage } from "./atlas";
import { element } from "./dom";
import type { HudInputMode } from "./hud-hints";
import { assetUrl } from "../platform/assets";
import { getGentleTiming } from "../platform/game-settings";
import {
  buildEncoreShrineView, startEncoreBattle,
  type EncoreModifierId, type State, type TextSpeed, type World,
} from "../core";
import type { ShortcutEncoreControl } from "../shell/input-shortcuts";
import { createEncoreShrine } from "./encore-shrine";
import { previewEncoreRematchOdds } from "./encore-shrine-odds";

const SVG_NS = "http://www.w3.org/2000/svg";
const TROPHY_IMG_URL = "assets/props/encore-shrine/star-trophy.webp";

export const MODIFIER_SHORT_NAMES: Readonly<Record<EncoreModifierId, string>> = {
  "brisk-breeze": "Brisk Breeze",
  "windup-surge": "Wind-Up Surge",
  "pure-heart": "Pure Heart",
};

/** Adapts the Dream Memory Shrine footer hint for touch, gamepad, and keyboard input. */
export function encoreFooterHint(
  inputMode: HudInputMode = "keyboard",
  touchActive = false,
): string {
  if (touchActive) {
    return "Tap a memory · Tap Star Challenges · Tap Begin Encore";
  }
  if (inputMode === "gamepad") {
    return "D-Pad pick a memory · L/R toggle Star Challenges · A launch · B close";
  }
  return (
    "Arrows/WASD pick a memory · 1/2/3 toggle Star Challenges · Enter/Z launch · Esc close"
  );
}

export function makeEncoreSvg(className: string, viewBox: string, markup: string): SVGSVGElement {
  const svg = document.createElementNS(SVG_NS, "svg");
  svg.setAttribute("class", className);
  svg.setAttribute("viewBox", viewBox);
  svg.setAttribute("aria-hidden", "true");
  svg.innerHTML = markup;
  return svg;
}

export function starSvg(filled: boolean): SVGSVGElement {
  const dash = filled ? "" : ' stroke-dasharray="2.1 1.6"';
  return makeEncoreSvg(
    "encore-star-svg",
    "0 0 20 20",
    '<path d="M10 1.8 L12.5 6.8 L18 7.6 L14 11.4 L14.9 16.9 L10 14.3 L5.1 16.9 ' +
      `L6 11.4 L2 7.6 L7.5 6.8 Z" fill="${filled ? "#f4c542" : "#efe4c8"}" ` +
      `stroke="#47321f" stroke-width="1.6" stroke-linejoin="round"${dash}/>`,
  );
}

const CUP_D =
  "M 13.2 10.6 H 26.8 V 17.8 C 26.8 21.8 23.8 24.6 20 24.6 C 16.2 24.6 13.2 21.8 13.2 17.8 Z";
const HANDLES_D =
  "M 13.2 12.4 H 10.6 C 9.3 12.4 8.8 14 9.3 16 C 9.8 18.1 11.4 19.2 13.4 19.1 " +
  "M 26.8 12.4 H 29.4 C 30.7 12.4 31.2 14 30.7 16 C 30.2 18.1 28.6 19.2 26.6 19.1";
const BASE_D = "M 18.2 24.4 H 21.8 V 27.4 L 25.4 29.4 V 31.4 H 14.6 V 29.4 L 18.2 27.4 Z";
const STAR_D =
  "M 20 13.4 L 21.1 16.1 L 23.8 17.1 L 21.1 18.1 L 20 20.8 L 18.9 18.1 L 16.2 17.1 L 18.9 16.1 Z";
const TWINKLE_D =
  "M 30.4 7.4 L 31.2 9.3 L 33.1 10.1 L 31.2 10.9 L 30.4 12.8 L 29.6 10.9 L 27.7 10.1 L 29.6 9.3 Z";

/** Creates a hand-inked circular golden trophy-cup SVG emblem (zero SVG text nodes). */
export function bossCrestSvg(won: boolean): SVGSVGElement {
  const op = won ? "" : ' stroke-opacity="0.72"';
  const hDash = won ? "" : ' stroke-dasharray="2.2 1.8"';
  const tw = won
    ? `<path d="${TWINKLE_D}" fill="#ffe878" stroke="#47321f" stroke-width="0.95"/>`
    : "";
  const svg = makeEncoreSvg(
    "encore-boss-crest",
    "0 0 40 40",
    `<path d="${HANDLES_D}" fill="none" stroke="#47321f"${op} stroke-width="1.7" ` +
      `stroke-linecap="round"${hDash}/>` +
      `<path d="${BASE_D}" fill="${won ? "#e6b647" : "#e6d2a4"}" stroke="#47321f"${op} ` +
      'stroke-width="1.5" stroke-linejoin="round"/>' +
      `<path d="${CUP_D}" fill="${won ? "#ffd966" : "#f1dfa9"}" stroke="#47321f"${op} ` +
      'stroke-width="1.6" stroke-linejoin="round"/>' +
      `<path d="${STAR_D}" fill="${won ? "#fff8d6" : "#fff8e0"}" stroke="#47321f"${op} ` +
      `stroke-width="0.95" stroke-linejoin="round"/>${tw}`,
  );
  svg.setAttribute("data-won", String(won));
  return svg;
}

export function makeTrophyImg(className: string): HTMLImageElement {
  const img = element("img", className);
  img.src = assetUrl(TROPHY_IMG_URL);
  img.alt = "";
  img.decoding = "async";
  img.setAttribute("aria-hidden", "true");
  return img;
}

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

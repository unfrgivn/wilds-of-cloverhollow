import { Graphics, type Container, type ContainerChild } from "pixi.js";
import type { State, World } from "../core";
import { weatherForArea } from "../core/weather";
import { getCozyWeatherMode } from "../platform/weather-prefs";
import type { AtmosphereOptions } from "./atmosphere-recipes";
import {
  computeDarkReveal, computeStoryAtmosphereOptions, computeViewportRect, type ViewportRect,
} from "./view-projections";

const DEFAULT_PAPER = 0xf8edcf;
const DARK_FADE_COLOR = 0x0f0b18;
const DARK_REVEAL_COLOR = 0x05040a;

/** Manages static backdrop, paper matte, viewport clip mask, dark reveal, and fade overlay. */
export class ViewBackdropFrame {
  readonly background = new Graphics();
  readonly paper = new Graphics();
  readonly fade = new Graphics();
  readonly viewportMask = new Graphics();
  viewportRect: ViewportRect = { x: 0, y: 0, width: 0, height: 0 };
  private staticWidth = 0;
  private staticHeight = 0;
  private staticPaper = 0;
  private staticFadeColor = DEFAULT_PAPER;
  private staticFadeFull = false;
  private darkRevealStart: number | null = null;
  private lastRevealAlpha = 0;

  invalidate(): void { this.staticWidth = 0; }
  triggerDarkReveal(): void { this.darkRevealStart = performance.now(); }
  clearDarkReveal(): void { this.darkRevealStart = null; }
  applyFade(fade: number): void { this.fade.alpha = Math.max(fade, this.lastRevealAlpha); }

  private fillFade(width: number, height: number, color: number, dark: boolean): void {
    const r = this.viewportRect;
    this.fade.clear().rect(dark ? 0 : r.x, dark ? 0 : r.y, dark ? width : r.width,
      dark ? height : r.height).fill(color);
    this.staticFadeColor = color; this.staticFadeFull = dark;
  }

  private drawStatic(
    width: number, height: number, viewW: number, viewH: number, paper: number,
    dark: boolean, darkColor: number, onResize: (rect: ViewportRect) => void,
  ): void {
    const rect = computeViewportRect(width, height, viewW, viewH);
    this.viewportRect = rect; onResize(rect);
    this.background.clear().rect(0, 0, width, height).fill(DEFAULT_PAPER);
    this.paper.clear().rect(rect.x, rect.y, rect.width, rect.height).fill(paper);
    this.viewportMask.clear().rect(rect.x, rect.y, rect.width, rect.height).fill(0xffffff);
    this.fillFade(width, height, dark ? darkColor : paper, dark);
    this.fade.alpha = 0;
    this.staticWidth = width; this.staticHeight = height; this.staticPaper = paper;
  }

  /** Syncs static/fade layers for one frame; returns false when area painting is not ready yet. */
  beginRender(p: {
    areaId: string; loadedAreaId: string | undefined; loadedPaper: number | undefined;
    transitionTone: string | undefined; width: number; height: number;
    viewWidth: number; viewHeight: number; paused: boolean; reducedMotion: boolean;
    onResize: (rect: ViewportRect) => void;
  }): boolean {
    const darkRevealActive = this.darkRevealStart !== null && !p.paused && !p.reducedMotion;
    if (p.loadedAreaId !== p.areaId) {
      this.drawStatic(
        p.width, p.height, p.viewWidth, p.viewHeight, p.loadedPaper ?? DEFAULT_PAPER,
        p.transitionTone === "dark" || darkRevealActive,
        darkRevealActive ? DARK_REVEAL_COLOR : DARK_FADE_COLOR, p.onResize,
      );
      this.fade.alpha = 1;
      return false;
    }
    const reveal = computeDarkReveal(
      this.darkRevealStart, performance.now(), p.paused, p.reducedMotion,
    );
    if (reveal.done) this.darkRevealStart = null;
    this.lastRevealAlpha = reveal.alpha;
    const darkFade = p.transitionTone === "dark" || reveal.alpha > 0.001;
    const darkColor = reveal.alpha > 0.001 ? DARK_REVEAL_COLOR : DARK_FADE_COLOR;
    const paper = p.loadedPaper ?? DEFAULT_PAPER;
    const color = darkFade ? darkColor : paper;
    if (p.width !== this.staticWidth || p.height !== this.staticHeight ||
        this.staticPaper !== paper) {
      this.drawStatic(
        p.width, p.height, p.viewWidth, p.viewHeight, paper, darkFade, darkColor, p.onResize,
      );
    } else if (color !== this.staticFadeColor || darkFade !== this.staticFadeFull) {
      this.fillFade(p.width, p.height, color, darkFade);
    }
    return true;
  }
}

/** Merges story atmosphere flags with active weather and syncs `dataset.activeWeather`. */
export function resolveWeatherAtmosphereOptions(
  world: Pick<World, "storyVariable">, state: Pick<State, "ink" | "critters" | "stickers" | "tick">,
  areaId: string, reducedMotion: boolean,
): AtmosphereOptions | undefined {
  const baseAtmos = computeStoryAtmosphereOptions(world, state, areaId, reducedMotion);
  const weatherInfo = weatherForArea(areaId, state.tick, getCozyWeatherMode());
  if (typeof document !== "undefined" &&
      document.documentElement.dataset.activeWeather !== weatherInfo.kind) {
    document.documentElement.dataset.activeWeather = weatherInfo.kind;
  }
  return weatherInfo.kind === "clear" ? baseAtmos : { ...baseAtmos, weather: weatherInfo.kind };
}

/** Wires `root`, clipped `viewport`, and layered `scene` containers in canonical z-order. */
export function mountGameViewLayers(p: {
  root: Container; viewport: Container; scene: Container; frame: ViewBackdropFrame;
  viewportChildren: readonly ContainerChild[]; rootOverlayChildren: readonly ContainerChild[];
  sceneChildren: readonly ContainerChild[];
}): void {
  p.viewport.addChild(...p.viewportChildren); p.viewport.mask = p.frame.viewportMask;
  p.root.addChild(p.frame.background, p.frame.paper, p.viewport, p.frame.viewportMask,
    ...p.rootOverlayChildren, p.frame.fade);
  p.scene.addChild(...p.sceneChildren);
}

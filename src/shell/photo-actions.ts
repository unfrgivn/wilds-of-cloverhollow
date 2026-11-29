import { Rectangle, type Application } from "pixi.js";
import type { State, World } from "../core";
import {
  stepPhotoWeatherMode,
  weatherBiomeForArea,
  weatherForArea,
  weatherLabel,
  type CozyWeatherKind,
} from "../core/weather";
import type { AudioController } from "../platform/audio";
import { stepPostcardStamp } from "../platform/postcard-stamps";
import { getCozyWeatherMode, setCozyWeatherMode } from "../platform/weather-prefs";
import { postcardToastMessage, type PostcardCapture } from "../ui/postcard";
import { deliverAreaPostcard } from "./feedback";

/** Returns true when Photo Mode's live sky cycler can change weather in `areaId`. */
export function canCyclePhotoWeather(areaId: string): boolean {
  return weatherBiomeForArea(areaId) !== "indoor";
}

/** Builds the live Photo Mode sky cycler callback (`W`/`Shift+W`, `[`/`]`, `LB`/`RB`, touch). */
export function createPhotoWeatherCycler(deps: {
  getArea: () => string;
  sound: AudioController;
  lightHaptic: () => void;
  photoToast: { show: (message: string) => void };
  invalidate: () => void;
}): (delta?: -1 | 1) => void {
  return (delta: -1 | 1 = 1) => {
    if (!canCyclePhotoWeather(deps.getArea())) {
      deps.photoToast.show("Indoors · Sheltered & Cozy");
      return;
    }
    const next = stepPhotoWeatherMode(getCozyWeatherMode(), delta);
    setCozyWeatherMode(next);
    deps.sound.playEffect(next === "clear" ? "toggle-off" : "toggle-on");
    deps.lightHaptic();
    deps.photoToast.show(`Sky · ${weatherLabel(next)}`);
    deps.invalidate();
  };
}

/** Builds the Photo Mode corner stamp cycler callback (`T`/`Shift+T`, stationery pill, touch). */
export function createPhotoStampCycler(deps: {
  invalidate: () => void;
}): (delta?: -1 | 1) => void {
  return (delta: -1 | 1 = 1) => {
    stepPostcardStamp(delta);
    deps.invalidate();
  };
}

/** Builds the Photo Mode Rule-of-Thirds viewfinder grid toggler (`G`, gamepad `X`, touch). */
export function createPhotoGridToggler(deps: {
  photoGrid: { toggle: () => boolean };
  playToggleFeedback: (on: boolean) => void;
  photoToast: { show: (message: string) => void };
  setGridActive?: (active: boolean) => void;
}): () => void {
  return () => {
    const on = deps.photoGrid.toggle();
    deps.setGridActive?.(on);
    deps.playToggleFeedback(on);
    deps.photoToast.show(on ? "Framing grid · On" : "Framing grid · Off");
  };
}

/** Captures a framed watercolor postcard from the Pixi stage and delivers it. */
export function createPostcardSnapper(deps: {
  app: Application;
  world: World;
  getState: () => State;
  isPhotoMode: () => boolean;
  canPhotoMode: () => boolean;
  sound: AudioController;
  lightHaptic: () => void;
  shutterFlash: { trigger: () => void };
  photoToast: { show: (message: string) => void };
  renderNow: () => void;
  getWeather?: () => CozyWeatherKind;
}): (options?: { download?: boolean }) => Promise<PostcardCapture | null> {
  return async (options) => {
    if (!deps.isPhotoMode() || !deps.canPhotoMode()) return null;
    deps.sound.playEffect("camera-shutter");
    deps.shutterFlash.trigger();
    deps.lightHaptic();
    deps.renderNow();
    deps.app.render();
    const extracted = deps.app.renderer.extract.canvas({
      target: deps.app.stage,
      frame: new Rectangle(0, 0, deps.app.screen.width, deps.app.screen.height),
      resolution: deps.app.renderer.resolution,
      clearColor: 0xf8edcf,
    });
    const sourceCanvas = extracted instanceof HTMLCanvasElement ? extracted : deps.app.canvas;
    const current = deps.getState();
    const weather =
      deps.getWeather?.() ?? weatherForArea(current.area, current.tick, getCozyWeatherMode()).kind;
    return deliverAreaPostcard(deps.world, current, sourceCanvas, {
      download: options?.download !== false,
      preferShare: document.documentElement.dataset.touch === "on",
      weather,
      onDelivered: (capture, delivery, deliveredWeather) => {
        if (deps.isPhotoMode()) {
          deps.photoToast.show(
            postcardToastMessage(delivery, capture.caption, deliveredWeather ?? weather),
          );
        }
      },
    });
  };
}

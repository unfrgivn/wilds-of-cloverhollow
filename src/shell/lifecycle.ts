import type { Application } from "pixi.js";
import { drainTicks, type ActionFrame, type Point, type State, type World } from "../core";
import { createGameSettings, type GameSettingsController } from "../platform/game-settings";
import { combineInputFrames, type GamepadInput } from "../platform/gamepad";
import { createInputSource, type InputSource } from "../platform/input";
import type { Keyboard } from "../platform/keyboard";
import type { TouchInput } from "../platform/touch";
import { hasOverworldTapAction } from "./feedback";
import { mergeNavSteerInput, type NavPathFollower } from "./nav-steer";
import { bindOverworldPointerSteer, type OverworldPointerTarget } from "./overworld-pointer";

export type ButtonSwallowName = "confirm" | "cancel" | "menu";

/** Creates persisted game settings synced to `<html data-reduced-motion="on|off">`. */
export function createSyncedGameSettings(invalidate: () => void): GameSettingsController {
  const sync = (): void => {
    document.documentElement.dataset.reducedMotion = settings.reducedMotion() ? "on" : "off";
  };
  const settings = createGameSettings(() => { sync(); invalidate(); });
  sync();
  return settings;
}

/** Tracks buttons held across overlay transitions so they stay ignored until released. */
export function createButtonSwallowTracker() {
  const swallowed = new Set<ButtonSwallowName>();
  const swallow = (button: ButtonSwallowName): void => { swallowed.add(button); };
  const swallowFromFrame = (frame: ActionFrame): void => {
    for (const button of ["confirm", "cancel", "menu"] as const) {
      if (frame[button]) swallowed.add(button);
    }
  };
  return { swallowed, swallow, swallowFromFrame };
}

export type LifecycleContext = {
  documentHidden: boolean;
  paused: boolean;
  areaLoading: boolean;
  contextLost?: boolean;
};

/**
 * Freezes live fixed-timestep ticking and resets elapsed accumulator time while
 * an area is loading, WebGL context is lost, or the tab/iOS app is hidden
 * during unpaused play, without interfering with paused harness stepping.
 */
export function shouldFreezeLiveLoop(ctx: LifecycleContext): boolean {
  return ctx.areaLoading || ctx.contextLost === true || (!ctx.paused && ctx.documentHidden);
}

export type SaveFlushContext = {
  qaActive: boolean;
  titleOpen: boolean;
  area: string;
  inFinale: boolean;
  inBattle: boolean;
  inArcade: boolean;
  autosaveNeeded: boolean;
};

/**
 * Returns true when hiding or unloading the page should flush an immediate
 * quiet autosave, guarding QA mode, title, harness, finale/credits, and
 * mid-battle or mid-arcade states.
 */
export function shouldFlushSaveOnHide(ctx: SaveFlushContext): boolean {
  return (
    !ctx.qaActive &&
    !ctx.titleOpen &&
    ctx.area !== "harness" &&
    !ctx.inFinale &&
    !ctx.inBattle &&
    !ctx.inArcade &&
    ctx.autosaveNeeded
  );
}

export type WebGlRecoveryTarget = Pick<
  HTMLCanvasElement,
  "addEventListener" | "removeEventListener"
>;

export type WebGlRecoveryCallbacks = {
  onLost: () => void;
  onRestored: () => void;
};

/**
 * Listens for WebGL context loss/restoration on the game canvas, calling
 * `event.preventDefault()` on loss so the browser/GPU can restore the context.
 */
export function bindWebGlRecovery(
  canvas: WebGlRecoveryTarget,
  callbacks: WebGlRecoveryCallbacks,
): { dispose: () => void } {
  const handleLost = (event: Event): void => {
    event.preventDefault();
    callbacks.onLost();
  };
  const handleRestored = (): void => {
    callbacks.onRestored();
  };
  canvas.addEventListener("webglcontextlost", handleLost);
  canvas.addEventListener("webglcontextrestored", handleRestored);
  return {
    dispose: () => {
      canvas.removeEventListener("webglcontextlost", handleLost);
      canvas.removeEventListener("webglcontextrestored", handleRestored);
    },
  };
}

export type BootLoaderDocument = {
  getElementById: (id: string) => { remove: () => void } | null;
};

/**
 * Removes the static `#boot-loader` splash element if present in `doc`.
 * Safe and idempotent when called multiple times or when `#boot-loader` is absent.
 */
export function dismissBootLoader(doc: BootLoaderDocument | null | undefined): void {
  doc?.getElementById("boot-loader")?.remove();
}

type BootErrorNodeBase = {
  className: string;
  textContent: string | null;
  style: { cssText: string };
  setAttribute(name: string, value: string): void;
  addEventListener(type: string, listener: () => void): void;
};

type BootErrorSurface<N extends BootErrorNodeBase> = {
  ownerDocument: BootLoaderDocument & {
    createElement(tag: string): N & { append(...nodes: N[]): void };
  };
  replaceChildren(...nodes: N[]): void;
};

export type BootErrorElement = BootErrorNodeBase & {
  append(...nodes: BootErrorElement[]): void;
};

export type BootErrorRoot = BootErrorSurface<BootErrorElement>;

function summarizeBootError(error: unknown): string {
  const raw = error instanceof Error ? error.message : String(error);
  const trimmed = raw.replace(/\s+/g, " ").trim();
  if (trimmed.length === 0) return "Something went sideways while opening the sketchbook.";
  return trimmed.length > 200 ? `${trimmed.slice(0, 197)}...` : trimmed;
}

function mountBootErrorCard<N extends BootErrorNodeBase>(
  root: BootErrorSurface<N>,
  error: unknown,
): void {
  const doc = root.ownerDocument;
  dismissBootLoader(doc);
  const wrap = doc.createElement("div");
  wrap.className = "boot-error-wrap";
  wrap.setAttribute("role", "alert");
  wrap.style.cssText = [
    "display:flex",
    "align-items:center",
    "justify-content:center",
    "width:100%",
    "height:100%",
    "padding:24px",
    "box-sizing:border-box",
    "background:#f8edcf",
    "color:#47321f",
    "font-family:'Fredoka','Nunito','Trebuchet MS',system-ui,sans-serif",
  ].join(";");

  const card = doc.createElement("div");
  card.className = "boot-error-card";
  card.style.cssText = [
    "max-width:420px",
    "width:100%",
    "padding:24px 28px",
    "background:#fff9eb",
    "border:3px solid #47321f",
    "border-radius:20px",
    "box-shadow:0 6px 0 #47321f",
    "text-align:center",
  ].join(";");

  const heading = doc.createElement("h1");
  heading.textContent = "Cloverhollow hit a bump!";
  heading.style.cssText = "margin:0 0 10px;font-size:24px;line-height:1.2;color:#47321f;";

  const summary = doc.createElement("p");
  summary.className = "boot-error-detail";
  summary.textContent = summarizeBootError(error);
  summary.style.cssText = [
    "margin:0 0 18px",
    "font-size:15px",
    "line-height:1.45",
    "color:#5f4630",
    "word-break:break-word",
  ].join(";");

  const button = doc.createElement("button");
  button.setAttribute("type", "button");
  button.className = "boot-error-reload";
  button.textContent = "Reload";
  button.style.cssText = [
    "padding:10px 24px",
    "font:inherit",
    "font-size:16px",
    "font-weight:700",
    "color:#47321f",
    "background:#a2ce8f",
    "border:2.5px solid #47321f",
    "border-radius:999px",
    "box-shadow:0 3px 0 #47321f",
    "cursor:pointer",
  ].join(";");
  button.addEventListener("click", () => {
    if (typeof window !== "undefined") window.location.reload();
  });

  card.append(heading, summary, button);
  wrap.append(card);
  root.replaceChildren(wrap);
}

function isDomElement(root: HTMLElement | BootErrorRoot): root is HTMLElement {
  return typeof HTMLElement !== "undefined" && root instanceof HTMLElement;
}

/**
 * Renders a self-contained Cloverhollow storybook recovery card inside `root`
 * when `boot()` rejects, with zero runtime cost on normal boot.
 */
export function renderBootError(root: HTMLElement | BootErrorRoot | null, error: unknown): void {
  if (root === null) return;
  if (isDomElement(root)) {
    mountBootErrorCard<HTMLElement>(root, error);
    return;
  }
  mountBootErrorCard<BootErrorElement>(root, error);
}

/** Logs a boot rejection (visible in Capacitor/iOS native logs) and renders the recovery card. */
export function reportBootFailure(error: unknown): void {
  const detail = error instanceof Error ? `${error.message}\n${error.stack ?? ""}` : String(error);
  console.error(`[cloverhollow] boot failed: ${detail}`);
  renderBootError(document.querySelector<HTMLElement>("#app"), error);
}

/** Initializes the PixiJS WebGL app, detaches auto-render, and mounts its canvas into `#app`. */
export async function mountPixiSurface(app: Application): Promise<void> {
  await app.init({
    resizeTo: window, backgroundColor: 0xf8edcf, antialias: true, autoDensity: true,
    resolution: Math.min(window.devicePixelRatio, 2), preference: "webgl",
  });
  app.renderer.background.color = 0xf8edcf;
  app.ticker.remove(app.render, app);
  const root = document.querySelector("#app");
  if (root === null) throw new Error("Missing #app root");
  root.appendChild(app.canvas);
}

export type LiveLoopDeps = {
  app: { canvas: HTMLCanvasElement; ticker: { add: (fn: () => void) => void }; render: () => void };
  isPaused: () => boolean;
  isAreaLoading: () => boolean;
  isDrawPending: () => boolean;
  clearDrawPending: () => void;
  invalidate: () => void;
  onPollFrame: () => void;
  onStepTitleClock: (dtMs: number, hidden: boolean) => void;
  onTick: () => boolean;
  onRender: (alpha: number) => void;
  onSuspend: () => void;
  onContextRestored: () => void;
  onPageHide: () => void;
};

/** Starts the fixed-timestep Pixi ticker loop and binds window/visibility/WebGL lifecycle hooks. */
export function startLiveLoop(deps: LiveLoopDeps): void {
  let last = performance.now();
  let accumulator = 0;
  let contextLost = false;
  deps.app.ticker.add(() => {
    deps.onPollFrame();
    const now = performance.now();
    const dtMs = Math.min(now - last, 250);
    accumulator += dtMs;
    last = now;
    deps.onStepTitleClock(dtMs, document.hidden || contextLost);
    const paused = deps.isPaused();
    if (shouldFreezeLiveLoop({
      documentHidden: document.hidden, paused, areaLoading: deps.isAreaLoading(), contextLost,
    })) {
      accumulator = 0;
    } else if (!paused) {
      const drained = drainTicks(accumulator, 1000 / 60, 5);
      accumulator = drained.remainingMs;
      for (let index = 0; index < drained.ticks; index += 1) {
        if (deps.onTick()) { accumulator = 0; break; }
      }
    }
    const stillLoading = deps.isAreaLoading();
    if (!contextLost && ((!paused && !document.hidden) || stillLoading || deps.isDrawPending())) {
      deps.clearDrawPending();
      const alpha =
        paused || stillLoading ? 1 : Math.min(1, Math.max(0, accumulator / (1000 / 60)));
      deps.onRender(alpha);
      deps.app.render();
    }
  });
  const suspend = (): void => { accumulator = 0; deps.onSuspend(); };
  for (const type of ["resize", "pointerdown", "pointerup"]) {
    window.addEventListener(type, deps.invalidate);
  }
  bindWebGlRecovery(deps.app.canvas, {
    onLost: () => { contextLost = true; suspend(); },
    onRestored: () => { contextLost = false; last = performance.now(); deps.onContextRestored(); },
  });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) suspend();
    else { last = performance.now(); accumulator = 0; deps.invalidate(); }
  });
  window.addEventListener("pagehide", deps.onPageHide);
}

export type OverworldInputDeps = {
  canvas: OverworldPointerTarget;
  world: World;
  view: {
    playerScreenPoint: (state: State) => Point | null;
    screenToWorldPoint: (screenPoint: Point) => Point | null;
    isResting: () => boolean;
  };
  keyboard: Keyboard;
  touch: TouchInput;
  gamepad: GamepadInput;
  navFollower: NavPathFollower;
  getState: () => State;
  canSteer: () => boolean;
  isPhotoMode: () => boolean;
  onPhotoSnap: () => void;
  onPhotoExit: () => void;
  invalidate: () => void;
};

/** Wires canvas pointer steering, nav-path tap-to-walk, and merged keyboard/touch/gamepad input. */
export function mountOverworldInput(deps: OverworldInputDeps): {
  overworldPointer: ReturnType<typeof bindOverworldPointerSteer>;
  releasePointer: () => void;
  input: InputSource;
} {
  const overworldPointer = bindOverworldPointerSteer({
    canvas: deps.canvas,
    canSteer: deps.canSteer,
    playerScreen: () => deps.view.playerScreenPoint(deps.getState()),
    playerWorld: () => deps.getState().player,
    onMove: (dir) => deps.touch.setPointerArrow(dir.x === 0 && dir.y === 0 ? null : dir),
    onTapNearPlayer: () => {
      if (hasOverworldTapAction(deps.world, deps.getState(), deps.view.isResting())) {
        deps.touch.tapButton("confirm");
      }
    },
    onTapGround: (screenPoint) => {
      const worldPoint = deps.view.screenToWorldPoint(screenPoint);
      if (worldPoint !== null && deps.navFollower.setTarget(deps.getState(), worldPoint)) {
        deps.invalidate();
      }
    },
    isPhotoMode: deps.isPhotoMode,
    isTouchUi: () => document.documentElement.dataset.touch === "on",
    onPhotoSnap: deps.onPhotoSnap,
    onPhotoExit: deps.onPhotoExit,
  });
  const releasePointer = (): void => {
    overworldPointer.release();
    deps.navFollower.clear();
  };
  const input = createInputSource(() => {
    overworldPointer.sync();
    return mergeNavSteerInput(
      combineInputFrames(deps.keyboard.frame(), deps.touch.sample(), deps.gamepad.frame()),
      overworldPointer.isActive(),
      deps.canSteer(),
      deps.navFollower,
      deps.getState(),
    );
  });
  return { overworldPointer, releasePointer, input };
}

export type BattlePeekController = {
  isOpen: () => boolean;
  set: (on: boolean) => void;
  closeSilent: () => void;
  sync: (allowed: boolean) => void;
};

/** Tracks the Battle Field Guide Peek toggle state with card audio & haptic feedback. */
export function createBattlePeekController(deps: {
  inBattle: () => boolean;
  canPeek: () => boolean;
  playEffect: (effect: "card-open" | "card-close") => void;
  lightHaptic: () => void;
  invalidate: () => void;
}): BattlePeekController {
  let open = false;
  return {
    isOpen: () => open,
    set: (on: boolean) => {
      const next = on && deps.canPeek();
      if (next === open) return;
      open = next;
      if (deps.inBattle()) {
        deps.playEffect(next ? "card-open" : "card-close");
        if (next) deps.lightHaptic();
      }
      deps.invalidate();
    },
    closeSilent: () => { open = false; },
    sync: (allowed: boolean) => { if (open && !allowed) open = false; },
  };
}

export type ShellResetDeps = {
  getState: () => State;
  applyState: (next: State) => void;
  clearJukeboxTrack: () => void;
  closeBattlePeek: () => void;
  clearTitleMode: () => void;
  clearSwallowed: () => void;
  clearTaps: () => void;
  touch: { resetStick: () => void };
  releasePointer: () => void;
  saveSession: { setSuppressed: (suppressed: boolean) => void; clearDirty: () => void };
  bannerTracker: { clear: () => void };
  saveToast: { hide: () => void };
  areaLoader: { reset: () => void; ensureArea: (force?: boolean) => Promise<void> };
  assets: { warmJournalAssets: (state: State) => Promise<void> };
  view: { resetCamera: () => void; clearDarkReveal: () => void };
  tickEffects: { resetTransient: () => void; resetCancelDown: () => void };
  audioSync: { reset: () => void };
  sound: { clearEffects: () => void };
  ribbonSync: { reset: () => void };
  discoveries: { syncBaseline: (state: State) => void };
  defeat: { reset: () => void };
  vitals: { hideToast: () => void };
  clubhouseHub: { closeAll: (silent?: boolean) => void };
  closeEncoreShrine: () => void;
  photo: { setMode: (active: boolean, silent?: boolean) => void };
  maddieWayfinder: { clear: () => void };
  resetQa: () => void;
  inputShortcuts: { resetInputMode: () => void };
  renderNow: () => void;
  invalidate: () => void;
};

/** Centralizes transient chrome clearing, area reloads, harness resets, and save imports. */
export function createShellResetController(deps: ShellResetDeps) {
  const clearTransientChrome = (keepDarkReveal = false): void => {
    deps.clearJukeboxTrack(); deps.closeBattlePeek(); deps.tickEffects.resetTransient();
    deps.audioSync.reset(); deps.ribbonSync.reset(); deps.discoveries.syncBaseline(deps.getState());
    deps.defeat.reset(); deps.vitals.hideToast(); deps.clubhouseHub.closeAll(true);
    deps.closeEncoreShrine(); deps.photo.setMode(false, true); deps.maddieWayfinder.clear();
    if (!keepDarkReveal) deps.view.clearDarkReveal();
  };
  const resetTransient = (reloadArea = true, keepDarkReveal = false): void => {
    deps.saveSession.clearDirty(); deps.bannerTracker.clear(); deps.saveToast.hide();
    clearTransientChrome(keepDarkReveal); deps.releasePointer();
    deps.areaLoader.reset(); deps.view.resetCamera(); void deps.areaLoader.ensureArea(reloadArea);
    void deps.assets.warmJournalAssets(deps.getState()); deps.invalidate();
  };
  const resetTransientUi = (): void => {
    deps.clearTitleMode(); clearTransientChrome(); deps.clearSwallowed();
  };
  const applyResetState = async (next: State): Promise<void> => {
    deps.clearTaps(); deps.releasePointer(); deps.touch.resetStick();
    deps.saveSession.setSuppressed(true); deps.saveSession.clearDirty();
    deps.applyState(next);
    deps.bannerTracker.clear(); deps.saveToast.hide(); deps.saveSession.setSuppressed(false);
    deps.areaLoader.reset(); deps.view.resetCamera();
    await Promise.all([
      deps.areaLoader.ensureArea(), deps.assets.warmJournalAssets(deps.getState()),
    ]);
    resetTransientUi(); deps.resetQa(); deps.sound.clearEffects();
    deps.inputShortcuts.resetInputMode(); deps.tickEffects.resetCancelDown();
  };
  const applyImportedSave = async (imported: State): Promise<void> => {
    deps.releasePointer(); deps.applyState(imported); deps.saveSession.clearDirty();
    deps.bannerTracker.clear(); deps.saveToast.hide(); deps.areaLoader.reset(); resetTransientUi();
    await Promise.all([
      deps.areaLoader.ensureArea(true), deps.assets.warmJournalAssets(deps.getState()),
    ]);
    deps.renderNow(); deps.invalidate();
  };
  return { clearTransientChrome, resetTransient, applyResetState, applyImportedSave };
}

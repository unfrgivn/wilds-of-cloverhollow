import type { Application } from "pixi.js";
import { drainTicks, type ActionFrame } from "../core";
import { createGameSettings, type GameSettingsController } from "../platform/game-settings";
import type { AudioSyncDeps } from "./audio-sync";
import { mountBootInputs } from "./shell-boot";

export {
  dismissBootLoader, renderBootError, reportBootFailure, summarizeBootError,
  type BootErrorElement, type BootErrorRoot, type BootLoaderDocument,
} from "./lifecycle-boot-error";
export {
  createBattlePeekController, createBootPlatform, createShellResetController,
  mountBootInputs, mountOverworldInput,
  type BattlePeekController, type OverworldInputDeps, type ShellResetDeps,
} from "./shell-boot";

export type ButtonSwallowName = "confirm" | "cancel" | "menu";

/** Creates persisted game settings synced to `<html data-reduced-motion="on|off">`. */
export function createSyncedGameSettings(invalidate: () => void): GameSettingsController {
  const sync = (): void => {
    document.documentElement.dataset.reducedMotion = settings.reducedMotion() ? "on" : "off";
  };
  const settings = createGameSettings(() => { sync(); invalidate(); });
  sync(); return settings;
}

/** Tracks buttons held across overlay transitions so they stay ignored until released. */
export function createButtonSwallowTracker() {
  const swallowed = new Set<ButtonSwallowName>();
  const swallow = (button: ButtonSwallowName): void => { swallowed.add(button); };
  const swallowFromFrame = (frame: ActionFrame): void => {
    for (const button of ["confirm", "cancel", "menu"] as const)
      if (frame[button]) swallowed.add(button);
  };
  return { swallowed, swallow, swallowFromFrame };
}

/** Composes boot inputs/sync with synced game settings and button swallow tracking. */
export function mountBootServices(deps: AudioSyncDeps) {
  const boot = mountBootInputs(deps);
  const gameSettings = createSyncedGameSettings(deps.invalidate);
  const { swallowed, swallow: swallowButton, swallowFromFrame } = createButtonSwallowTracker();
  return { ...boot, gameSettings, swallowed, swallowButton, swallowFromFrame };
}
export type LifecycleContext = {
  documentHidden: boolean; paused: boolean; areaLoading: boolean; contextLost?: boolean;
};

/** Freezes live fixed-timestep ticking when loading, context-lost, or hidden during live play. */
export function shouldFreezeLiveLoop(ctx: LifecycleContext): boolean {
  return ctx.areaLoading || ctx.contextLost === true || (!ctx.paused && ctx.documentHidden);
}

export type SaveFlushContext = {
  qaActive: boolean; titleOpen: boolean; area: string; inFinale: boolean;
  inBattle: boolean; inArcade: boolean; autosaveNeeded: boolean;
};

/** Returns true when hiding/unloading should flush an immediate quiet autosave. */
export function shouldFlushSaveOnHide(ctx: SaveFlushContext): boolean {
  return !ctx.qaActive && !ctx.titleOpen && ctx.area !== "harness" &&
    !ctx.inFinale && !ctx.inBattle && !ctx.inArcade && ctx.autosaveNeeded;
}

export type WebGlRecoveryTarget =
  Pick<HTMLCanvasElement, "addEventListener" | "removeEventListener">;
export type WebGlRecoveryCallbacks = { onLost: () => void; onRestored: () => void };

/** Listens for WebGL context loss/restoration, calling `preventDefault()` on loss. */
export function bindWebGlRecovery(
  canvas: WebGlRecoveryTarget, callbacks: WebGlRecoveryCallbacks,
): { dispose: () => void } {
  const handleLost = (event: Event): void => { event.preventDefault(); callbacks.onLost(); };
  const handleRestored = (): void => { callbacks.onRestored(); };
  canvas.addEventListener("webglcontextlost", handleLost);
  canvas.addEventListener("webglcontextrestored", handleRestored);
  return {
    dispose: () => {
      canvas.removeEventListener("webglcontextlost", handleLost);
      canvas.removeEventListener("webglcontextrestored", handleRestored);
    },
  };
}

/** Initializes the PixiJS WebGL app, detaches auto-render, and mounts its canvas into `#app`. */
export async function mountPixiSurface(app: Application): Promise<void> {
  await app.init({
    resizeTo: window, backgroundColor: 0xf8edcf, antialias: true, autoDensity: true,
    resolution: Math.min(window.devicePixelRatio, 2), preference: "webgl",
  });
  app.renderer.background.color = 0xf8edcf; app.ticker.remove(app.render, app);
  const root = document.querySelector("#app");
  if (root === null) throw new Error("Missing #app root");
  root.appendChild(app.canvas);
}

export type LiveLoopDeps = {
  app: { canvas: HTMLCanvasElement; ticker: { add: (fn: () => void) => void }; render: () => void };
  isPaused: () => boolean; isAreaLoading: () => boolean; isDrawPending: () => boolean;
  clearDrawPending: () => void; invalidate: () => void; onPollFrame: () => void;
  onStepTitleClock: (dtMs: number, hidden: boolean) => void;
  onTick: () => boolean; onRender: (alpha: number) => void;
  onSuspend: () => void; onContextRestored: () => void; onPageHide: () => void;
};

/** Starts the fixed-timestep Pixi ticker loop and binds window/visibility/WebGL lifecycle hooks. */
export function startLiveLoop(deps: LiveLoopDeps): void {
  let last = performance.now(); let accumulator = 0; let contextLost = false;
  deps.app.ticker.add(() => {
    deps.onPollFrame();
    const now = performance.now(); const dtMs = Math.min(now - last, 250);
    accumulator += dtMs; last = now;
    deps.onStepTitleClock(dtMs, document.hidden || contextLost);
    const paused = deps.isPaused();
    if (shouldFreezeLiveLoop({
      documentHidden: document.hidden, paused, areaLoading: deps.isAreaLoading(), contextLost,
    })) { accumulator = 0; } else if (!paused) {
      const drained = drainTicks(accumulator, 1000 / 60, 5); accumulator = drained.remainingMs;
      for (let index = 0; index < drained.ticks; index += 1)
        if (deps.onTick()) { accumulator = 0; break; }
    }
    const stillLoading = deps.isAreaLoading();
    if (!contextLost && ((!paused && !document.hidden) || stillLoading || deps.isDrawPending())) {
      deps.clearDrawPending();
      const alpha = paused || stillLoading
        ? 1 : Math.min(1, Math.max(0, accumulator / (1000 / 60)));
      deps.onRender(alpha); deps.app.render();
    }
  });
  const suspend = (): void => { accumulator = 0; deps.onSuspend(); };
  for (const type of ["resize", "pointerdown", "pointerup"])
    window.addEventListener(type, deps.invalidate);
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

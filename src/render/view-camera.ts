import { lanternTierBonuses, type Area, type Point, type State } from "../core";
import { cutsceneCameraPoint, interpolatePoint, smoothFollowCamera } from "./camera";
import { transitionZoom } from "./fade";
import { computeLanternBlend } from "./overworld-vfx-glints";

export type ViewportRect = { x: number; y: number; width: number; height: number };

export type OverworldCameraFrame = {
  canInterpolate: boolean;
  alpha: number;
  playerPos: Point;
  camera: Point;
  zoomScale: number;
  zoomOffsetX: number;
  zoomOffsetY: number;
};

export type LanternVisualFrame = {
  on: boolean;
  blend: number;
  showDusk: boolean;
  tintAlpha: number;
  centerX: number;
  centerY: number;
  spotlightAlpha: number;
  spotlightWidth: number;
  spotlightHeight: number;
  spotlightTint: number;
  glowRevealBonus: number;
};

/** Computes the letterboxed viewport rectangle inside the canvas. */
export function computeViewportRect(
  width: number,
  height: number,
  viewWidth: number,
  viewHeight: number,
): ViewportRect {
  const scale = Math.min(width / viewWidth, height / viewHeight);
  const viewW = viewWidth * scale;
  const viewH = viewHeight * scale;
  return {
    x: (width - viewW) / 2,
    y: (height - viewH) / 2,
    width: viewW,
    height: viewH,
  };
}

/** Computes camera position, player interpolation, and door-transition zoom transform. */
export function computeOverworldCameraFrame(params: {
  area: Area;
  state: State;
  previousState: State | undefined;
  previousCamera: Point | undefined;
  width: number;
  height: number;
  viewWidth: number;
  viewHeight: number;
  resolution: number;
  doorFadeTicks: number;
  paused: boolean;
  reducedMotion: boolean;
  alpha: number;
}): OverworldCameraFrame {
  const {
    area,
    state,
    previousState,
    previousCamera,
    width,
    height,
    viewWidth,
    viewHeight,
    resolution,
    doorFadeTicks,
    paused,
    reducedMotion,
  } = params;
  const canInterpolate =
    !paused &&
    previousState !== undefined &&
    previousState.area === state.area &&
    state.transition === null;
  const alpha = canInterpolate ? Math.max(0, Math.min(1, params.alpha)) : 1;
  const playerPos = canInterpolate
    ? interpolatePoint(previousState.player, state.player, alpha)
    : state.player;
  const snapCamera =
    paused ||
    reducedMotion ||
    previousCamera === undefined ||
    state.transition !== null ||
    area.id === "harness";
  const scale = Math.min(width / viewWidth, height / viewHeight);
  const csCam = state.cutscene?.camera;
  let camera: Point;
  let cutsceneZoom = 1;
  if (csCam !== null && csCam !== undefined) {
    const prevCam = previousState?.cutscene?.camera;
    const canInterpCam = canInterpolate && prevCam !== null && prevCam !== undefined;
    const camFocus = canInterpCam
      ? interpolatePoint(prevCam, csCam, alpha)
      : { x: csCam.x, y: csCam.y };
    const camZoom = canInterpCam
      ? prevCam.zoom + (csCam.zoom - prevCam.zoom) * alpha
      : csCam.zoom;
    camera = cutsceneCameraPoint(camFocus, { width: viewWidth, height: viewHeight }, area);
    cutsceneZoom =
      area.id === "harness" || reducedMotion
        ? 1
        : Math.max(0.85, Math.min(1.35, camZoom));
  } else {
    camera = smoothFollowCamera(
      previousCamera,
      playerPos,
      state.facing,
      { width: viewWidth, height: viewHeight },
      area,
      { x: 80, y: 60 },
      snapCamera,
    );
  }
  const letterboxX = (width - viewWidth * scale) / 2;
  const letterboxY = (height - viewHeight * scale) / 2;
  const offsetX = Math.round((letterboxX - camera.x * scale) * resolution) / resolution;
  const offsetY = Math.round((letterboxY - camera.y * scale) * resolution) / resolution;
  const doorZoom =
    area.id === "harness" || reducedMotion
      ? 1
      : transitionZoom(state.transition, doorFadeTicks);
  const zoom = doorZoom * cutsceneZoom;
  const zoomScale = scale * zoom;
  const centerX = width / 2;
  const centerY = height / 2;
  const zoomOffsetX = zoom === 1 ? offsetX : centerX + (offsetX - centerX) * zoom;
  const zoomOffsetY = zoom === 1 ? offsetY : centerY + (offsetY - centerY) * zoom;
  return { canInterpolate, alpha, playerPos, camera, zoomScale, zoomOffsetX, zoomOffsetY };
}

/** Computes texture URLs and entity aliases to unload outside the current + previous window. */
export function computeAreaEvictions(params: {
  residentUrls: readonly string[];
  previousUrls: readonly string[];
  nextUrls: readonly string[];
  residentEntityAliases: readonly string[];
  previousEntities: readonly string[];
  nextEntities: readonly string[];
  permanentAliases: ReadonlySet<string>;
}): { evictedUrls: string[]; unloadKeys: string[] } {
  const prevUrlSet = new Set(params.previousUrls);
  const evictedUrls = params.residentUrls.filter(
    (url) => !params.nextUrls.includes(url) && !prevUrlSet.has(url),
  );
  const keepEntities = new Set([...params.previousEntities, ...params.nextEntities]);
  const entityEvictions = params.residentEntityAliases.filter(
    (alias) => !keepEntities.has(alias) && !params.permanentAliases.has(alias),
  );
  return { evictedUrls, unloadKeys: [...evictedUrls, ...entityEvictions] };
}

/** Evaluates blacklight lantern dusk blend, spotlight center, and alpha for the current frame. */
export function computeLanternVisuals(
  state: Pick<State, "lantern" | "battle" | "arcade" | "tick" | "toolTiers">,
  playerPos: Point,
  previousBlend: number,
  previousTick: number | undefined,
  snapLantern: boolean,
  reducedMotion: boolean,
): LanternVisualFrame {
  const on = state.lantern && state.battle === null && state.arcade === null;
  const blend = computeLanternBlend(previousBlend, previousTick, state.tick, on, snapLantern);
  const showDusk = blend > 0.001 && state.battle === null && state.arcade === null;
  const b = lanternTierBonuses(state);
  const wave = reducedMotion ? 0 : (0.04 + 0.03 * b.shimmerPulse) * Math.sin(state.tick / 16);
  const scale = !reducedMotion && b.shimmerPulse > 0
    ? 1 + 0.045 * b.shimmerPulse * Math.sin(state.tick / 22) : 1;
  return {
    on, blend, showDusk, tintAlpha: 0.63 * blend, centerX: playerPos.x, centerY: playerPos.y - 46,
    spotlightAlpha: (0.36 + b.spotlightAlphaBoost + wave) * blend,
    spotlightWidth: Math.round(b.spotlightWidth * scale),
    spotlightHeight: Math.round(b.spotlightHeight * scale),
    spotlightTint: b.spotlightTint, glowRevealBonus: b.glowRevealBonus,
  };
}

export const DARK_REVEAL_MS = 320;

/** Computes the live-only 320 ms dark reveal fade-out alpha after resuming from defeat. */
export function computeDarkReveal(
  startedAt: number | null, nowMs: number, paused: boolean, reducedMotion: boolean,
): { alpha: number; done: boolean } {
  if (startedAt === null || paused || reducedMotion) return { alpha: 0, done: true };
  const elapsed = Math.max(0, nowMs - startedAt);
  if (elapsed >= DARK_REVEAL_MS) return { alpha: 0, done: true };
  const t = elapsed / DARK_REVEAL_MS;
  return { alpha: 1 - t * t * (3 - 2 * t), done: false };
}

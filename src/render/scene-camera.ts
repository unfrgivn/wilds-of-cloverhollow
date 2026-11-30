import type { Container, Graphics } from "pixi.js";

/** Explicit scene transform supplied by a dev editor that drives the camera itself. */
export type SceneCameraOverride = { offsetX: number; offsetY: number; scale: number };

/** The render systems the scene camera writes to (see `GameViewSystems`). */
export type SceneCameraTargets = {
  scene: Container;
  emissiveLayer: Container;
  lantern: { syncTransform(x: number, y: number, scale: number): void };
  viewport: Container;
  frame: { viewportMask: Graphics };
};

/** Camera-directed scene transform for one rendered frame. */
export type SceneCameraFrame = { zoomScale: number; zoomOffsetX: number; zoomOffsetY: number };

/**
 * Applies the camera transform, or an editor's explicit scene override, to the scene layers.
 * An override also drops the viewport clip so editors can frame the whole area.
 */
export function applySceneCamera(
  targets: SceneCameraTargets,
  frame: SceneCameraFrame,
  override: SceneCameraOverride | undefined,
): void {
  const scale = override?.scale ?? frame.zoomScale;
  const x = override?.offsetX ?? frame.zoomOffsetX;
  const y = override?.offsetY ?? frame.zoomOffsetY;
  for (const layer of [targets.scene, targets.emissiveLayer]) {
    layer.scale.set(scale); layer.position.set(x, y);
  }
  targets.lantern.syncTransform(x, y, scale);
  targets.viewport.mask = override === undefined ? targets.frame.viewportMask : null;
  targets.frame.viewportMask.visible = override === undefined;
}

/** Current rendered scene transform in stage CSS pixels. */
export function sceneCameraTransform(scene: Container): SceneCameraOverride {
  const { position, scale } = scene;
  return { offsetX: position.x, offsetY: position.y, scale: scale.x };
}

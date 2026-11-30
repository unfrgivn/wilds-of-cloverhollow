import type { Point } from "../core";
import type { SceneCameraOverride } from "../render/scene-camera";

const MIN_ZOOM = 0.5;
const MAX_ZOOM = 2.2;
const FIT_PAD = 24;

export type EditorViewport = {
  stageWidth: () => number;
  stageHeight: () => number;
  setStageSize: (width: number, height: number) => void;
  fitToArea: (area: { width: number; height: number }) => void;
  transform: () => SceneCameraOverride;
  zoomAt: (factor: number, anchor: Point) => void;
  panBy: (dx: number, dy: number) => void;
  zoomPercent: () => number;
  zoomScale: () => number;
};

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export function createEditorViewport(): EditorViewport {
  let zoom = 1;
  let fitScale = 1;
  let panX = 0;
  let panY = 0;
  let stageW = 920;
  let stageH = 660;

  const fitToArea = (area: { width: number; height: number }): void => {
    fitScale = Math.min(
      (stageW - FIT_PAD * 2) / area.width,
      (stageH - FIT_PAD * 2) / area.height,
    );
    zoom = 1;
    panX = Math.round((stageW - area.width * fitScale) / 2);
    panY = Math.round((stageH - area.height * fitScale) / 2);
  };

  const transform = (): SceneCameraOverride => ({
    offsetX: panX, offsetY: panY, scale: fitScale * zoom,
  });

  const zoomAt = (factor: number, anchor: Point): void => {
    const oldScale = fitScale * zoom;
    const nextZoom = clamp(zoom * factor, MIN_ZOOM, MAX_ZOOM);
    const nextScale = fitScale * nextZoom;
    const wx = (anchor.x - panX) / oldScale;
    const wy = (anchor.y - panY) / oldScale;
    zoom = nextZoom;
    panX = anchor.x - wx * nextScale;
    panY = anchor.y - wy * nextScale;
  };

  return {
    stageWidth: () => stageW,
    stageHeight: () => stageH,
    setStageSize: (width, height) => { stageW = width; stageH = height; },
    fitToArea,
    transform,
    zoomAt,
    panBy: (dx, dy) => { panX += dx; panY += dy; },
    zoomPercent: () => Math.round(zoom * 100),
    zoomScale: () => zoom,
  };
}

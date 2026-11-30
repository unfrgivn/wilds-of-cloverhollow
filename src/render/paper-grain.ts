import { CanvasSource, Texture, TilingSprite } from "pixi.js";
import type { Area, Point } from "../core";
import {
  CSS_GRAIN_SIZE, generateColdPressPaperGrainPixels, generateCssPaperGrainPixels,
  PAPER_GRAIN_LIVE_ALPHA, PAPER_GRAIN_PAUSED_ALPHA, PAPER_GRAIN_SIZE,
} from "./paper-grain-pixels";
import type { ViewportRect } from "./view-projections";

export {
  generateColdPressPaperGrainPixels, generateCssPaperGrainPixels,
  PAPER_GRAIN_LIVE_ALPHA, PAPER_GRAIN_PAUSED_ALPHA, PAPER_GRAIN_SIZE,
};

const PAPER_GRAIN_STYLE_ID = "cloverhollow-paper-grain-style";

const PAPER_GRAIN_CSS_RULE = [
  ':root[data-paper-grain="live"] .sticker-dialogue,',
  ':root[data-paper-grain="live"] .sticker-choice,',
  ':root[data-paper-grain="live"] .sticker-prompt,',
  ':root[data-paper-grain="live"] .journal-book,',
  ':root[data-paper-grain="live"] .area-banner,',
  ':root[data-paper-grain="live"] .battle-hud,',
  ':root[data-paper-grain="live"] .battle-command,',
  ':root[data-paper-grain="live"] .save-toast {',
  "  background-image: var(--cloverhollow-paper-grain);",
  "  background-size: 128px 128px;",
  "  background-repeat: repeat;",
  "}",
].join("\n");

let cachedColdPressTexture: Texture | null = null;
let cachedCssDataUrl: string | null = null;
let cssHookInitialized = false;
let lastPaperGrainMode: "live" | "paused" | "off" | "" = "";

function createGrainCanvas(size: number, pixels: Uint8ClampedArray): HTMLCanvasElement | null {
  if (typeof document === "undefined") return null;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (ctx === null) return null;
  const image = ctx.createImageData(size, size);
  image.data.set(pixels);
  ctx.putImageData(image, 0, 0);
  return canvas;
}

/** Returns the shared cached 256x256 repeat-mode cold-press watercolor paper Texture. */
export function getColdPressPaperGrainTexture(): Texture {
  if (cachedColdPressTexture !== null) return cachedColdPressTexture;
  const canvas = createGrainCanvas(
    PAPER_GRAIN_SIZE, generateColdPressPaperGrainPixels(PAPER_GRAIN_SIZE),
  );
  if (canvas === null) return Texture.WHITE;
  cachedColdPressTexture = new Texture({
    source: new CanvasSource({ resource: canvas, addressMode: "repeat", scaleMode: "linear" }),
  });
  return cachedColdPressTexture;
}

/** Returns a cached 128x128 PNG data URL for CSS sticker paper-grain unity. */
export function getCssPaperGrainDataUrl(): string {
  if (cachedCssDataUrl !== null) return cachedCssDataUrl;
  const canvas = createGrainCanvas(CSS_GRAIN_SIZE, generateCssPaperGrainPixels(CSS_GRAIN_SIZE));
  if (canvas === null) return "";
  cachedCssDataUrl = canvas.toDataURL("image/png");
  return cachedCssDataUrl;
}

/** Syncs the `data-paper-grain` DOM hook and injects the idempotent CSS unity rule. */
export function syncPaperGrainCssHook(mode: "live" | "paused" | "off"): void {
  if (typeof document === "undefined") return;
  if (mode === lastPaperGrainMode && (mode !== "live" || cssHookInitialized)) return;
  lastPaperGrainMode = mode;
  document.documentElement.dataset.paperGrain = mode;
  if (mode === "live" && !cssHookInitialized) {
    cssHookInitialized = true;
    const dataUrl = getCssPaperGrainDataUrl();
    if (dataUrl.length > 0) {
      document.documentElement.style.setProperty(
        "--cloverhollow-paper-grain", `url("${dataUrl}")`,
      );
    }
    if (document.getElementById(PAPER_GRAIN_STYLE_ID) === null) {
      const style = document.createElement("style");
      style.id = PAPER_GRAIN_STYLE_ID;
      style.textContent = PAPER_GRAIN_CSS_RULE;
      document.head.appendChild(style);
    }
  }
}

const lastTelemetry = {
  cameraZoom: "", cameraFraming: "", cameraShake: "", grassTufts: "", footstepKind: "",
};

/** Dev/harness-only DOM dataset reflection for camera & living-ground telemetry. */
export function syncPresentationTelemetry(values: {
  zoom: number; framing: string; shake: number; grassTufts: number; footstepKind: string;
}): void {
  if (typeof document === "undefined") return;
  const ds = document.documentElement.dataset;
  const zoom = values.zoom.toFixed(3);
  const shake = values.shake.toFixed(2);
  const tufts = String(values.grassTufts);
  if (zoom !== lastTelemetry.cameraZoom) { lastTelemetry.cameraZoom = zoom; ds.cameraZoom = zoom; }
  if (values.framing !== lastTelemetry.cameraFraming) {
    lastTelemetry.cameraFraming = values.framing; ds.cameraFraming = values.framing;
  }
  if (shake !== lastTelemetry.cameraShake) {
    lastTelemetry.cameraShake = shake; ds.cameraShake = shake;
  }
  if (tufts !== lastTelemetry.grassTufts) {
    lastTelemetry.grassTufts = tufts; ds.grassTufts = tufts;
  }
  if (values.footstepKind !== lastTelemetry.footstepKind) {
    lastTelemetry.footstepKind = values.footstepKind; ds.footstepKind = values.footstepKind;
  }
}

/**
 * Manages unified cold-press watercolor paper grain across both the paused
 * scene baseline sprite (`alpha = 0.035`) and the live stage-wide overlay
 * (`alpha = 0.05`) + DOM CSS sticker paper unity.
 */
export class PaperGrainOverlay {
  readonly sceneSprite: TilingSprite;
  readonly stageSprite: TilingSprite;

  constructor(pausedBaselineTexture: Texture) {
    this.sceneSprite = new TilingSprite({
      texture: pausedBaselineTexture, width: 960, height: 720,
    });
    this.sceneSprite.label = "paper-grain";
    this.sceneSprite.blendMode = "multiply";
    this.sceneSprite.alpha = PAPER_GRAIN_PAUSED_ALPHA;
    this.sceneSprite.visible = false;

    this.stageSprite = new TilingSprite({
      texture: getColdPressPaperGrainTexture(), width: 960, height: 720,
    });
    this.stageSprite.label = "paper-grain:stage";
    this.stageSprite.blendMode = "multiply";
    this.stageSprite.alpha = PAPER_GRAIN_LIVE_ALPHA;
    this.stageSprite.visible = false;
  }

  mountArea(area: Pick<Area, "id" | "width" | "height">): void {
    this.sceneSprite.visible = area.id !== "harness";
    this.sceneSprite.width = area.width;
    this.sceneSprite.height = area.height;
    this.sceneSprite.position.set(0, 0);
  }

  update(params: {
    areaId: string; paused: boolean; overworldVisible: boolean; viewportRect: ViewportRect;
    width: number; height: number; camera: Point; baseScale: number;
  }): void {
    if (params.areaId === "harness") {
      this.sceneSprite.visible = false; this.stageSprite.visible = false;
      syncPaperGrainCssHook("off");
      return;
    }
    if (params.paused) {
      this.sceneSprite.visible = true; this.stageSprite.visible = false;
      syncPaperGrainCssHook("paused");
      return;
    }
    this.sceneSprite.visible = false; this.stageSprite.visible = true;
    if (params.overworldVisible) {
      const { x, y, width, height } = params.viewportRect;
      this.stageSprite.position.set(x, y);
      this.stageSprite.width = width;
      this.stageSprite.height = height;
      this.stageSprite.tilePosition.set(
        -Math.round(params.camera.x * params.baseScale),
        -Math.round(params.camera.y * params.baseScale),
      );
    } else {
      this.stageSprite.position.set(0, 0);
      this.stageSprite.width = params.width;
      this.stageSprite.height = params.height;
      this.stageSprite.tilePosition.set(0, 0);
    }
    syncPaperGrainCssHook("live");
  }
}

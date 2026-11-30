import type { CozyWeatherKind } from "../core/weather";
import { getPostcardFrame, type PostcardFrameId } from "../platform/postcard-album";
import { getPostcardStamp, type PostcardStampId } from "../platform/postcard-stamps";
import {
  paintStationeryBackground, paintStationeryPhotoAccent, stationeryPalette,
} from "./postcard-frame-paint";
import { drawCloverStamp, drawWeatherStamp } from "./postcard-canvas-stamps";
import { drawPostcardCornerStamp, postcardStampReserve } from "./postcard-stamp-paint";

export type { PostcardFrameId } from "../platform/postcard-album";
export type { PostcardStampId } from "../platform/postcard-stamps";
export type ComposedPostcard = { dataUrl: string; width: number; height: number };
export type PostcardImageSource = HTMLCanvasElement | HTMLImageElement;

function isImageElement(source: PostcardImageSource): source is HTMLImageElement {
  return typeof HTMLImageElement !== "undefined" && source instanceof HTMLImageElement;
}

function sourceDimensions(source: PostcardImageSource): { width: number; height: number } {
  if (isImageElement(source)) {
    return { width: source.naturalWidth, height: source.naturalHeight };
  }
  return { width: source.width, height: source.height };
}

function formatStampText(caption: string): string {
  const trimmed = caption.trim();
  if (trimmed.length === 0) return "Wilds of Cloverhollow";
  if (/wilds of cloverhollow/i.test(trimmed)) return trimmed;
  return `Wilds of Cloverhollow · ${trimmed}`;
}

function renderPostcardCanvas(
  source: PostcardImageSource,
  caption: string,
  subcaption = "",
  weather?: CozyWeatherKind,
  frame?: PostcardFrameId,
  stamp?: PostcardStampId,
): HTMLCanvasElement | null {
  const { width: srcWidth, height: srcHeight } = sourceDimensions(source);
  if (srcWidth <= 0 || srcHeight <= 0) return null;
  const padX = Math.max(24, Math.round(srcWidth * 0.032));
  const padTop = padX;
  const padBottom = Math.max(60, Math.round(srcHeight * 0.095));
  const width = srcWidth + padX * 2;
  const height = srcHeight + padTop + padBottom;
  const canvas = document.createElement("canvas");
  canvas.width = width; canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (ctx === null) return null;

  const activeFrame = frame ?? getPostcardFrame();
  const activeStamp = stamp ?? getPostcardStamp();
  const palette = stationeryPalette(activeFrame);
  paintStationeryBackground(ctx, width, height, padX, srcWidth, activeFrame);
  ctx.drawImage(source, padX, padTop, srcWidth, srcHeight);
  paintStationeryPhotoAccent(ctx, padX, padTop, srcWidth, srcHeight, width, height, activeFrame);

  const stripMidY = padTop + srcHeight + padBottom * 0.52;
  const fontSize = Math.max(16, Math.round(padBottom * 0.34));
  const subFontSize = Math.max(13, Math.round(padBottom * 0.25));
  const cloverSize = Math.max(10, Math.round(padBottom * 0.19));
  drawCloverStamp(ctx, padX + cloverSize + 4, stripMidY, cloverSize, palette);

  let subX = padX + cloverSize * 2 + 16;
  if (weather !== undefined && weather !== "clear") {
    const gap = Math.max(10, Math.round(cloverSize * 0.85));
    const stampSize = Math.round(cloverSize * 1.05);
    const stampX = padX + cloverSize * 2 + 4 + gap + stampSize;
    drawWeatherStamp(ctx, stampX, stripMidY, stampSize, weather, palette.stampRing);
    subX = stampX + stampSize + Math.max(12, Math.round(cloverSize * 0.95));
  }

  const stampReserve = postcardStampReserve(width, activeStamp);
  const stampTextRight = width - padX - 4 - stampReserve;
  const stampText = formatStampText(caption);
  ctx.fillStyle = palette.ink;
  ctx.font = `800 ${fontSize}px Nunito, "Trebuchet MS", sans-serif`;
  ctx.textAlign = "right"; ctx.textBaseline = "middle";
  const stampWidth = ctx.measureText(stampText).width;
  ctx.fillText(stampText, stampTextRight, stripMidY);

  const cleanSub = subcaption.trim();
  if (cleanSub.length > 0) {
    const maxSubWidth = Math.max(120, stampTextRight - 16 - stampWidth - subX);
    ctx.fillStyle = palette.subInk;
    ctx.font = `700 ${subFontSize}px Nunito, "Trebuchet MS", sans-serif`;
    ctx.textAlign = "left"; ctx.textBaseline = "middle";
    ctx.fillText(cleanSub.toUpperCase(), subX, stripMidY, maxSubWidth);
  }
  drawPostcardCornerStamp(ctx, width, height, activeStamp, activeFrame === "starlight");
  return canvas;
}

/** Composes a live canvas or painted image inside the active storybook postcard stationery. */
export function composePostcardFrame(
  source: PostcardImageSource,
  caption: string,
  subcaption = "",
  weather?: CozyWeatherKind,
  frame?: PostcardFrameId,
  stamp?: PostcardStampId,
): ComposedPostcard | null {
  const canvas = renderPostcardCanvas(source, caption, subcaption, weather, frame, stamp);
  if (canvas === null) return null;
  const dataUrl = canvas.toDataURL("image/png");
  if (!dataUrl.startsWith("data:image/png;base64,")) return null;
  return { dataUrl, width: canvas.width, height: canvas.height };
}

/** Composes a compact JPEG scrapbook copy (`maxWidth = 640`, quality `0.85`) for localStorage. */
export function createPostcardAlbumCopy(
  source: PostcardImageSource,
  caption: string,
  subcaption = "",
  weather?: CozyWeatherKind,
  maxWidth = 640,
  frame?: PostcardFrameId,
  stamp?: PostcardStampId,
): ComposedPostcard | null {
  const full = renderPostcardCanvas(source, caption, subcaption, weather, frame, stamp);
  if (full === null) return null;
  let target = full;
  if (maxWidth > 0 && full.width > maxWidth) {
    const compact = document.createElement("canvas");
    compact.width = maxWidth;
    compact.height = Math.max(1, Math.round((full.height * maxWidth) / full.width));
    const ctx = compact.getContext("2d");
    if (ctx !== null) {
      ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = "high";
      ctx.drawImage(full, 0, 0, compact.width, compact.height);
      target = compact;
    }
  }
  const dataUrl = target.toDataURL("image/jpeg", 0.85);
  if (!/^data:image\/(?:jpeg|png);base64,/.test(dataUrl)) return null;
  return { dataUrl, width: target.width, height: target.height };
}

/** Composes a framed Cloverhollow Postcard PNG and returns its data URL. */
export function composePostcard(
  source: PostcardImageSource,
  caption: string,
  frame?: PostcardFrameId,
  stamp?: PostcardStampId,
): string | null {
  return composePostcardFrame(source, caption, "", undefined, frame, stamp)?.dataUrl ?? null;
}
